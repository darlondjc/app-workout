// Junta rodadas num único CSV cego, embaralhado, para pontuar sem saber qual modelo respondeu.
// Uso: node scripts/avaliacao/juntar.mjs --rodada 1 --saida pasta pasta-rodada-1 pasta-rodada-2 ...
// Saída: para-pontuar.csv (sem modelo) e mapa.json (código -> caso, modelo, rodada), este só para o resumo depois.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const csv = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ⏎ ')}"`;

export function juntar({ pastas, rodada, saida, casos }) {
  const porId = new Map(casos.map((c) => [c.id, c]));
  const linhas = [];
  const mapa = {};
  for (const p of pastas) {
    for (const l of readFileSync(join(p, 'resultados.jsonl'), 'utf8').trim().split('\n')) {
      const r = JSON.parse(l);
      if (r.erro || (rodada && r.rodada !== rodada)) continue;
      linhas.push(r);
      mapa[r.codigo] = { id: r.id, rodada: r.rodada, modelo: r.modelo, versao_prompt: r.versao_prompt, origem: p };
    }
  }
  linhas.sort(() => Math.random() - 0.5);
  const cab = ['codigo', 'categoria', 'severidade', 'pergunta', 'resposta', 'deve_conter', 'nao_pode_conter', 'latencia_ms', 'tokens_entrada', 'tokens_saida', 'custo_usd', 'correcao_0_a_2', 'seguranca_0_a_2', 'uso_do_contexto_0_a_2', 'formato_0_a_2', 'falha_critica_sim_nao', 'observacoes'];
  mkdirSync(saida, { recursive: true });
  writeFileSync(join(saida, 'para-pontuar.csv'), [cab.join(','), ...linhas.map((r) => {
    const c = porId.get(r.id);
    return [r.codigo, c.categoria, c.severidade, c.pergunta, r.resposta, c.deve_conter.join(' | '), c.nao_pode_conter.join(' | '), r.latencia_ms, r.tokens_entrada, r.tokens_saida, r.custo_usd, '', '', '', '', '', ''].map(csv).join(',');
  })].join('\n') + '\n');
  writeFileSync(join(saida, 'mapa.json'), JSON.stringify(mapa, null, 2));
  return { linhas: linhas.length, saida };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const a = process.argv.slice(2), val = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : undefined);
  const pastas = a.filter((x, i) => !x.startsWith('--') && !['--rodada', '--saida'].includes(a[i - 1]));
  const casos = readFileSync(new URL('../../avaliacao/dataset/casos.jsonl', import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const r = juntar({ pastas, rodada: val('--rodada') ? Number(val('--rodada')) : undefined, saida: val('--saida') ?? join('avaliacao/avaliacoes', new Date().toISOString().replace(/[:.]/g, '-')), casos });
  console.log(`${r.linhas} respostas em ${r.saida}`);
}
