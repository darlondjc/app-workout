import { INSTRUCAO_BASE, contextoExercicio, montarInstrucao } from './assistente-contexto';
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
