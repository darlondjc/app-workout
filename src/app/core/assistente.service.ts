import { Injectable } from '@angular/core';
import { montarInstrucao } from './assistente-contexto';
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
  /** Falso quando o Firebase não está configurado (o app segue só no aparelho). */
  readonly disponivel = FIREBASE_CONFIG !== null;

  /** Manda a pergunta com o histórico recente e devolve a resposta aos pedaços, conforme chega. */
  async *perguntar(historico: Mensagem[], pergunta: string, ...contextos: string[]): AsyncGenerator<string> {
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
