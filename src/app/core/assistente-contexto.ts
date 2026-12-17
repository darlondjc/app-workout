import { Exercise, Ficha, Labels } from './models';

/** Instruções fixas do assistente: papel, limites e quando mandar procurar um profissional. */
export const INSTRUCAO_BASE = `Você é o assistente de treino do App Workout. Responda sempre em português do Brasil, com linguagem simples e direta, em poucos parágrafos curtos.
Ajude com dúvidas sobre exercícios, técnica, execução, divisão de treino, descanso, progressão de carga e prevenção de lesões.
Você não é médico nem fisioterapeuta: não diagnostique, não prescreva remédios nem tratamentos.
Se a pessoa descrever dor aguda, dor no peito, tontura, falta de ar, formigamento, inchaço ou dor que persiste, diga para parar o exercício e procurar um profissional de saúde.
Se a pergunta não for sobre treino, saúde ou o uso do app, diga com educação que só ajuda com isso.
Quando houver o contexto de um exercício, use-o como base e não invente dados que não estejam nele.`;

/** Descreve o exercício aberto em poucas linhas (nome, músculos, equipamento, nível e passos), para ir junto da pergunta. */
export function contextoExercicio(
  e: Exercise,
  nome: string,
  labels: Labels | null,
  passos: string[] = [],
): string {
  const musculo = (m: string) => labels?.muscles[m] ?? m;
  const linhas = [`Exercício em foco: ${nome}.`];
  if (e.primaryMuscles.length) linhas.push(`Músculos principais: ${e.primaryMuscles.map(musculo).join(', ')}.`);
  if (e.secondaryMuscles.length) linhas.push(`Músculos secundários: ${e.secondaryMuscles.map(musculo).join(', ')}.`);
  if (e.equipment) linhas.push(`Equipamento: ${labels?.equipment[e.equipment] ?? e.equipment}.`);
  linhas.push(`Nível: ${labels?.level[e.level] ?? e.level}.`);
  if (passos.length) linhas.push(`Passos:\n${passos.map((p, i) => `${i + 1}. ${p}`).join('\n')}`);
  return linhas.join('\n');
}

/** Descreve o treino (ficha) com cada exercício, séries, repetições, carga e descanso; exercícios conjugados saem marcados. */
export function contextoFicha(ficha: Ficha, nomeDe: (exerciseId: string) => string): string {
  const linhas = [`Treino em foco: ${ficha.nome}${ficha.conjunto ? ` (ficha ${ficha.conjunto.nome})` : ''}.`];
  if (!ficha.itens.length) return `${linhas[0]} Ainda sem exercícios.`;
  linhas.push('Exercícios, na ordem:');
  ficha.itens.forEach((it, i) => {
    const alvo = it.unidade === 'min' ? `${it.reps} min` : `${it.series}x${it.reps}`;
    const partes = [alvo];
    if (it.unidade !== 'min' && it.carga > 0) partes.push(`${it.carga} kg`);
    if (it.descanso > 0) partes.push(`descanso ${it.descanso}s`);
    if (it.par) partes.push('conjugado com o vizinho');
    const nota = it.nota?.trim().slice(0, 100);
    linhas.push(`${i + 1}. ${nomeDe(it.exerciseId)}: ${partes.join(', ')}${nota ? ` (nota: ${nota})` : ''}`);
  });
  return linhas.join('\n');
}

/** Instrução completa do modelo: a base fixa mais o contexto, quando houver. */
export function montarInstrucao(...contextos: (string | undefined)[]): string {
  const extra = contextos.filter(Boolean).join('\n\n');
  return extra ? `${INSTRUCAO_BASE}\n\n${extra}` : INSTRUCAO_BASE;
}
