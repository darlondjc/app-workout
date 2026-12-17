import { Injectable } from '@angular/core';
import { montarInstrucao, respostaAlerta } from './assistente-contexto';
import { MODO_ASSISTENTE } from './assistente.config';
import { respostaDeExemplo, respostaEmPedacos } from './assistente-teste';
import { FIREBASE_CONFIG } from './firebase.config';

/** Modelo do protótipo (camada gratuita via Firebase AI Logic). Confirmar o nome vigente no console antes de usar. */
export const MODELO_ASSISTENTE = 'gemini-3.5-flash-lite';

/** Teto de tokens por resposta e de mensagens guardadas no histórico enviado (controle de custo; veja docs/assistente-ia.md). */
export const MAX_TOKENS_RESPOSTA = 400;
export const MAX_MENSAGENS_HISTORICO = 6;

export interface Mensagem {
  papel: 'pessoa' | 'assistente';
  texto: string;
}

/** Protótipo: chama o modelo direto do app. Em produção a chamada passa por uma Cloud Function com cota por usuário. */
@Injectable({ providedIn: 'root' })
export class AssistenteService {
  /** Respostas prontas de exemplo, sem IA (veja `assistente.config.ts`). */
  readonly modoTeste = MODO_ASSISTENTE === 'teste';
  /** Falso com o assistente desligado, ou, no modo IA, sem o Firebase configurado (o app segue só no aparelho). */
  readonly disponivel = MODO_ASSISTENTE === 'teste' || (MODO_ASSISTENTE === 'ia' && FIREBASE_CONFIG !== null);

  /** Manda a pergunta com o histórico recente e devolve a resposta aos pedaços, conforme chega. */
  async *perguntar(historico: Mensagem[], pergunta: string, ...contextos: string[]): AsyncGenerator<string> {
    // O encaminhamento de urgência vale em qualquer modo, inclusive no teste, e dispensa o modelo.
    const alerta = respostaAlerta(pergunta);
    if (alerta) {
      yield alerta;
      return;
    }
    if (this.modoTeste) {
      yield* respostaEmPedacos(respostaDeExemplo(pergunta));
      return;
    }
    if (!FIREBASE_CONFIG) throw new Error('assistente indisponível');
    const [app, ai] = await Promise.all([import('firebase/app'), import('firebase/ai')]);
    const instancia = app.getApps()[0] ?? app.initializeApp(FIREBASE_CONFIG);
    const modelo = ai.getGenerativeModel(ai.getAI(instancia, { backend: new ai.GoogleAIBackend() }), {
      model: MODELO_ASSISTENTE,
      systemInstruction: montarInstrucao(...contextos),
      generationConfig: { maxOutputTokens: MAX_TOKENS_RESPOSTA },
    });
    const chat = modelo.startChat({
      history: historico.slice(-MAX_MENSAGENS_HISTORICO).map((m) => ({
        role: m.papel === 'pessoa' ? 'user' : 'model',
        parts: [{ text: m.texto }],
      })),
    });
    const { stream } = await chat.sendMessageStream(pergunta);
    for await (const pedaco of stream) yield pedaco.text();
  }
}
