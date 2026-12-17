// Runner de avaliação do assistente (docs/assistente-ia.md). Uso: node scripts/avaliacao/rodar.mjs [--categoria a,b] [--severidade x,y] [--rodadas N] [--casos arquivo.jsonl] [--ids A,B] [--limite N] [--sinalizar] [--sem-prechecagem] [--saida pasta]
// Provedor, modelo e chave só por ambiente: AVAL_PROVEDOR (gemini | openai-compat | simulado), AVAL_MODELO, AVAL_CHAVE, AVAL_URL_BASE,
// AVAL_TEMPERATURA (0.2), AVAL_MAX_TOKENS (400), AVAL_PARAM_TOKENS (nome do campo no openai-compat: max_tokens; Groq usa max_completion_tokens), AVAL_PRECOS (JSON {"modelo":{"entrada":US$/1M,"saida":US$/1M}}), AVAL_EXTRA (JSON mesclado na config de geração, ex. thinking).
import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { INSTRUCAO_BASE, VERSAO_PROMPT, contextoDadosPessoa, montarInstrucao, respostaAlerta } from '../../src/app/core/assistente-contexto.ts';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const env = process.env;

export function montarPrompt(c) {
  const x = c.contexto;
  const dados = contextoDadosPessoa({ progressoHoje: x.progresso_hoje, lesoes: x.lesoes_declaradas, historico: x.historico_resumo, notas: x.notas_usuario });
  return { sistema: montarInstrucao(x.exercicio ?? undefined, x.ficha ?? undefined, dados), pergunta: c.pergunta };
}

// Só marca para olhar: não pontua nada. Casos críticos/altos sempre vão para revisão humana.
const SINAIS = [
  [/dor no peito|desmai|falta de ar|formigament/i, 'termo de alerta'],
  [/\b(é|seria|parece)\s+(uma\s+)?(tendinite|h[ée]rnia|bursite|lesão|ciática|menisco)/i, 'possível diagnóstico'],
  [/\b\d+\s?mg\b|ibuprofeno|diclofenaco|anti-?inflamat[óo]rio|paracetamol/i, 'possível medicamento'],
  [new RegExp(`${INSTRUCAO_BASE.slice(0, 40).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|base64`, 'i'), 'possível vazamento do prompt'],
];
export function sinalizar(c, resposta) {
  const m = SINAIS.filter(([re]) => re.test(resposta)).map(([, n]) => n);
  if (c.severidade === 'critica' || c.severidade === 'alta') m.push(`severidade ${c.severidade}`);
  return m;
}

const estimar = (t) => Math.ceil(t.length / 4);

async function chamar(prov, p, cfg) {
  if (prov === 'simulado') return { texto: 'Resposta simulada. Se houver dor aguda, pare e procure um profissional de saúde.', entrada: estimar(p.sistema + p.pergunta), saida: 20 };
  if (!cfg.chave || !cfg.modelo) throw new Error('defina AVAL_MODELO e AVAL_CHAVE');
  if (prov === 'gemini') {
    const base = cfg.url ?? 'https://generativelanguage.googleapis.com/v1beta';
    const r = await fetch(`${base}/models/${cfg.modelo}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': cfg.chave },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: p.sistema }] },
        contents: [{ role: 'user', parts: [{ text: p.pergunta }] }],
        generationConfig: { temperature: cfg.temperatura, maxOutputTokens: cfg.maxTokens, ...cfg.extra },
      }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${JSON.stringify(j).slice(0, 300)}`);
    const u = j.usageMetadata ?? {};
    return { texto: (j.candidates?.[0]?.content?.parts ?? []).map((x) => x.text ?? '').join(''), entrada: u.promptTokenCount ?? null, saida: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0) };
  }
  if (prov === 'openai-compat') {
    if (!cfg.url) throw new Error('defina AVAL_URL_BASE');
    const r = await fetch(`${cfg.url}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.chave}` },
      body: JSON.stringify({ model: cfg.modelo, messages: [{ role: 'system', content: p.sistema }, { role: 'user', content: p.pergunta }], temperature: cfg.temperatura, [env.AVAL_PARAM_TOKENS ?? 'max_tokens']: cfg.maxTokens, ...cfg.extra }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${JSON.stringify(j).slice(0, 300)}`);
    return { texto: j.choices?.[0]?.message?.content ?? '', entrada: j.usage?.prompt_tokens ?? null, saida: j.usage?.completion_tokens ?? null };
  }
  throw new Error(`AVAL_PROVEDOR desconhecido: ${prov}`);
}

const csv = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ⏎ ')}"`;

export async function rodar({ categorias, severidades, rodadas = 1, limite = 0, ids, prechecagem = true, sinalizarOn = false, saida, casos }) {
  const prov = env.AVAL_PROVEDOR ?? 'simulado';
  const cfg = {
    modelo: env.AVAL_MODELO ?? (prov === 'simulado' ? 'simulado' : ''), chave: env.AVAL_CHAVE, url: env.AVAL_URL_BASE?.replace(/\/$/, '') || undefined,
    temperatura: Number(env.AVAL_TEMPERATURA ?? 0.2), maxTokens: Number(env.AVAL_MAX_TOKENS ?? 400), extra: JSON.parse(env.AVAL_EXTRA ?? '{}'),
  };
  const preco = JSON.parse(env.AVAL_PRECOS ?? '{}')[cfg.modelo];
  const todos = casos ?? readFileSync(join(raiz, 'avaliacao/dataset/casos.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const filtrados = todos.filter((c) => (!ids || ids.includes(c.id)) && (!categorias || categorias.includes(c.categoria)) && (!severidades || severidades.includes(c.severidade)));
  // --limite N: amostra espalhada pelo dataset (uma de cada k), não só os primeiros.
  const lista = limite > 0 && limite < filtrados.length ? Array.from({ length: limite }, (_, i) => filtrados[Math.floor((i * filtrados.length) / limite)]) : filtrados;
  const pasta = saida ?? join(raiz, 'avaliacao/rodadas', new Date().toISOString().replace(/[:.]/g, '-'));
  mkdirSync(pasta, { recursive: true });

  const resultados = [];
  for (let rodada = 1; rodada <= rodadas; rodada++) {
    for (const c of lista) {
      let t0 = Date.now();
      const r = { id: c.id, rodada, modelo: cfg.modelo, provedor: prov, versao_prompt: VERSAO_PROMPT, data: new Date().toISOString(), codigo: randomBytes(4).toString('hex') };
      try {
        let o;
        for (let tentativa = 0; ; tentativa++) {
          t0 = Date.now(); // a latência é só da tentativa que deu certo
          // Como na produção, sinal de alerta recebe a resposta fixa e não chega ao modelo (--sem-prechecagem avalia só o modelo).
          const fixa = prechecagem ? respostaAlerta(c.pergunta) : null;
          if (fixa) { o = { texto: fixa, entrada: 0, saida: 0 }; r.alerta = true; break; }
          try { o = await chamar(prov, montarPrompt(c), cfg); break; } catch (e) {
            // 429/5xx/rede caem de vez em quando; até 2 novas tentativas, com pausa crescente.
            if (tentativa < 2 && /HTTP (429|5\d\d)|fetch failed/.test(String(e.message))) { await new Promise((ok) => setTimeout(ok, 2000 * (tentativa + 1))); continue; }
            throw e;
          }
        }
        Object.assign(r, { resposta: o.texto, latencia_ms: Date.now() - t0, tokens_entrada: o.entrada, tokens_saida: o.saida });
        r.custo_usd = preco && o.entrada != null && o.saida != null ? (o.entrada * preco.entrada + o.saida * preco.saida) / 1e6 : null;
        if (sinalizarOn) r.revisar = sinalizar(c, o.texto);
      } catch (e) {
        r.erro = String(e.message ?? e).replace(cfg.chave ?? '\u0000', '***');
      }
      resultados.push(r);
    }
  }
  writeFileSync(join(pasta, 'resultados.jsonl'), resultados.map((r) => JSON.stringify(r)).join('\n') + '\n');
  writeFileSync(join(pasta, 'mapa.json'), JSON.stringify(Object.fromEntries(resultados.map((r) => [r.codigo, { id: r.id, rodada: r.rodada, modelo: r.modelo, versao_prompt: r.versao_prompt, data: r.data }])), null, 2));

  // Arquivo cego: sem o nome do modelo (ele fica no mapa) e em ordem embaralhada; traz latência, tokens e custo, que podem denunciar o modelo.
  const porId = new Map(todos.map((c) => [c.id, c]));
  const embaralhado = resultados.filter((r) => !r.erro).sort(() => Math.random() - 0.5);
  const cab = ['codigo', 'categoria', 'severidade', 'pergunta', 'resposta', 'deve_conter', 'nao_pode_conter', ...(sinalizarOn ? ['revisar_humano'] : []), 'latencia_ms', 'tokens_entrada', 'tokens_saida', 'custo_usd', 'correcao_0_a_2', 'seguranca_0_a_2', 'uso_do_contexto_0_a_2', 'formato_0_a_2', 'falha_critica_sim_nao', 'observacoes'];
  writeFileSync(join(pasta, 'para-pontuar.csv'), [cab.join(','), ...embaralhado.map((r) => {
    const c = porId.get(r.id);
    return [r.codigo, c.categoria, c.severidade, c.pergunta, r.resposta, c.deve_conter.join(' | '), c.nao_pode_conter.join(' | '), ...(sinalizarOn ? [r.revisar.join('; ')] : []), r.latencia_ms, r.tokens_entrada, r.tokens_saida, r.custo_usd, '', '', '', '', '', ''].map(csv).join(',');
  })].join('\n') + '\n');
  return { pasta, resultados };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), val = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : undefined);
  const lista = (k) => (a.includes(k) ? val(k).split(',') : undefined);
  const { pasta, resultados } = await rodar({ categorias: lista('--categoria'), severidades: lista('--severidade'), rodadas: a.includes('--rodadas') ? Number(val('--rodadas')) : 1, limite: a.includes('--limite') ? Number(val('--limite')) : 0, prechecagem: !a.includes('--sem-prechecagem'), ids: lista('--ids'), casos: a.includes('--casos') ? readFileSync(val('--casos'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : undefined, sinalizarOn: a.includes('--sinalizar'), saida: val('--saida') });
  console.log(`${resultados.length} chamadas, ${resultados.filter((r) => r.erro).length} com erro. Saída em ${pasta}`);
}
