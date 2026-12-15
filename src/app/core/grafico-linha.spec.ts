import { areaSuave, caminhoSuave } from './grafico-linha';

describe('grafico-linha', () => {
  it('sem pontos ou com um só, não desenha curva', () => {
    expect(caminhoSuave([])).toBe('');
    expect(caminhoSuave([{ cx: 5, cy: 5 }])).toBe('M5.0 5.0');
    expect(areaSuave([{ cx: 5, cy: 5 }], 100)).toBe('');
  });

  it('passa por todos os pontos', () => {
    const d = caminhoSuave([{ cx: 0, cy: 10 }, { cx: 10, cy: 40 }, { cx: 20, cy: 20 }]);
    expect(d.startsWith('M0.0 10.0')).toBeTrue();
    expect(d).toContain('10.0 40.0');
    expect(d.endsWith('20.0 20.0')).toBeTrue();
  });

  it('não estoura nos picos: os pontos de controle ficam entre os valores vizinhos', () => {
    const ys = [10, 40, 20, 20, 5];
    const d = caminhoSuave(ys.map((cy, i) => ({ cx: i * 10, cy })));
    const controles = [...d.matchAll(/C([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+)/g)];
    controles.forEach((c, i) => {
      const baixo = Math.min(ys[i], ys[i + 1]);
      const alto = Math.max(ys[i], ys[i + 1]);
      for (const v of [Number(c[2]), Number(c[4])]) {
        expect(v).toBeGreaterThanOrEqual(baixo - 0.06);
        expect(v).toBeLessThanOrEqual(alto + 0.06);
      }
    });
  });

  it('a área fecha na linha de base', () => {
    const d = areaSuave([{ cx: 0, cy: 10 }, { cx: 10, cy: 20 }], 100);
    expect(d).toContain('L10.0 100.0 L0.0 100.0 Z');
  });
});
