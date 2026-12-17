import { INSTRUCAO_BASE, contextoExercicio, contextoFicha, montarInstrucao } from './assistente-contexto';
import { Exercise, Labels } from './models';

const ex: Exercise = {
  id: 'supino',
  name: 'Bench Press',
  force: 'push',
  level: 'beginner',
  mechanic: 'compound',
  equipment: 'barbell',
  primaryMuscles: ['chest'],
  secondaryMuscles: ['triceps'],
  category: 'strength',
};
const labels = {
  muscles: { chest: 'Peitoral', triceps: 'Tríceps' },
  equipment: { barbell: 'Barra' },
  level: { beginner: 'Iniciante' },
} as unknown as Labels;

describe('assistente-contexto', () => {
  it('descreve o exercício em português, com os passos numerados', () => {
    const t = contextoExercicio(ex, 'Supino reto', labels, ['Deite no banco', 'Empurre a barra']);
    expect(t).toContain('Exercício em foco: Supino reto.');
    expect(t).toContain('Músculos principais: Peitoral.');
    expect(t).toContain('Músculos secundários: Tríceps.');
    expect(t).toContain('Equipamento: Barra.');
    expect(t).toContain('Nível: Iniciante.');
    expect(t).toContain('1. Deite no banco\n2. Empurre a barra');
  });

  it('sem rótulos nem passos, usa os valores originais e omite os passos', () => {
    const t = contextoExercicio({ ...ex, secondaryMuscles: [], equipment: null }, 'Supino', null);
    expect(t).toContain('Músculos principais: chest.');
    expect(t).not.toContain('secundários');
    expect(t).not.toContain('Equipamento');
    expect(t).not.toContain('Passos');
  });

  it('a instrução do modelo é a base, mais o contexto quando houver', () => {
    expect(montarInstrucao()).toBe(INSTRUCAO_BASE);
    expect(montarInstrucao('Exercício em foco: X.')).toBe(`${INSTRUCAO_BASE}\n\nExercício em foco: X.`);
  });
});

describe('contextoFicha', () => {
  const nomes: Record<string, string> = { a: 'Supino reto', b: 'Crucifixo', c: 'Esteira' };
  const ficha = {
    id: 'f1',
    nome: 'Peito e Tríceps',
    conjunto: { id: 'c1', nome: 'ABC' },
    itens: [
      { exerciseId: 'a', series: 4, reps: 8, carga: 60, descanso: 90 },
      { exerciseId: 'b', series: 3, reps: 12, carga: 0, descanso: 60, par: 'p1', nota: 'banco na posição 4' },
      { exerciseId: 'c', series: 1, reps: 10, unidade: 'min' as const, carga: 0, descanso: 0 },
    ],
  };

  it('lista os exercícios na ordem, com séries, carga, descanso, conjugado e nota', () => {
    const t = contextoFicha(ficha, (id) => nomes[id]);
    expect(t).toContain('Treino em foco: Peito e Tríceps (ficha ABC).');
    expect(t).toContain('1. Supino reto: 4x8, 60 kg, descanso 90s');
    expect(t).toContain('2. Crucifixo: 3x12, descanso 60s, conjugado com o vizinho (nota: banco na posição 4)');
    expect(t).toContain('3. Esteira: 10 min');
  });

  it('treino sem exercícios avisa que está vazio', () => {
    expect(contextoFicha({ id: 'f2', nome: 'Vazio', itens: [] }, (id) => id)).toBe('Treino em foco: Vazio. Ainda sem exercícios.');
  });

  it('montarInstrucao junta vários contextos e ignora os vazios', () => {
    expect(montarInstrucao('A', undefined, 'B')).toBe(`${INSTRUCAO_BASE}\n\nA\n\nB`);
  });
});
