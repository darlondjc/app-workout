/**
 * Como o assistente de treino funciona neste build:
 * - `desligado`: some de todas as telas.
 * - `teste`: respostas prontas de exemplo, sem chamar nenhuma IA (nem Firebase) e sem custo.
 * - `ia`: responde de verdade pelo Gemini (precisa do Firebase configurado e do AI Logic ativado no console).
 * Para mudar, troque o valor abaixo e publique de novo.
 */
export type ModoAssistente = 'desligado' | 'teste' | 'ia';

export const MODO_ASSISTENTE: ModoAssistente = 'teste';
