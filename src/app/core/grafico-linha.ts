export interface Xy {
  cx: number;
  cy: number;
}

const n1 = (v: number) => v.toFixed(1);

/**
 * Curva suave que passa por todos os pontos (spline cúbica monótona, Fritsch–Carlson):
 * não "estoura" acima do maior valor nem abaixo do menor entre dois pontos, então a curva nunca mente.
 * Com 1 ponto devolve vazio; com 2, uma reta.
 */
export function caminhoSuave(p: Xy[]): string {
  if (p.length === 0) return '';
  let d = `M${n1(p[0].cx)} ${n1(p[0].cy)}`;
  if (p.length === 1) return d;
  const dx = p.slice(1).map((q, i) => q.cx - p[i].cx);
  const m = p.slice(1).map((q, i) => (dx[i] === 0 ? 0 : (q.cy - p[i].cy) / dx[i]));
  const t = p.map((_, i) => {
    if (i === 0) return m[0];
    if (i === p.length - 1) return m[i - 1];
    return m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  });
  // Limita a inclinação para a curva não passar do alvo entre pontos vizinhos.
  for (let i = 0; i < m.length; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i];
    const b = t[i + 1] / m[i];
    const h = Math.hypot(a, b);
    if (h > 3) {
      t[i] = (3 * a * m[i]) / h;
      t[i + 1] = (3 * b * m[i]) / h;
    }
  }
  for (let i = 0; i < p.length - 1; i++) {
    const k = dx[i] / 3;
    d += ` C${n1(p[i].cx + k)} ${n1(p[i].cy + t[i] * k)} ${n1(p[i + 1].cx - k)} ${n1(p[i + 1].cy - t[i + 1] * k)} ${n1(p[i + 1].cx)} ${n1(p[i + 1].cy)}`;
  }
  return d;
}

/** Fecha a curva até a linha de base, para pintar a área embaixo dela. */
export function areaSuave(p: Xy[], yBase: number): string {
  if (p.length < 2) return '';
  return `${caminhoSuave(p)} L${n1(p[p.length - 1].cx)} ${n1(yBase)} L${n1(p[0].cx)} ${n1(yBase)} Z`;
}
