import { MEDIDAS } from './medidas';

/**
 * Importação de arquivos de balança de bioimpedância (CSV) para os exames do aluno.
 * Cada marca tem um perfil com os nomes de coluna que costuma usar; o professor sempre confere e ajusta o mapeamento
 * antes de importar, porque os arquivos variam com o modelo, o idioma do app e a versão.
 */

export type CampoImport = 'data' | 'peso' | 'gordura' | 'musculo' | 'visceral' | 'tmb' | 'agua' | 'osso' | 'imc' | 'cintura';

/** Medidas de um exame: as de `MEDIDAS` (gordura %, músculo kg, visceral, cintura cm, TMB) mais peso, água, osso e IMC. */
export type MedidasExame = Partial<Record<Exclude<CampoImport, 'data'>, number>>;

export interface Balanca {
  id: string;
  nome: string;
  /** Trechos de nome de coluna (já normalizados) por campo. */
  colunas: Partial<Record<CampoImport, string[]>>;
}

export const BALANCAS: readonly Balanca[] = [
  {
    id: 'withings',
    nome: 'Withings (Health Mate)',
    colunas: {
      data: ['date', 'data'],
      peso: ['weightkg', 'weight', 'peso'],
      gordura: ['fatmasskg', 'fatratio', 'fatmass', 'fat'],
      musculo: ['musclemasskg', 'musclemass'],
      agua: ['hydrationkg', 'hydration'],
      osso: ['bonemasskg', 'bonemass'],
    },
  },
  {
    id: 'xiaomi',
    nome: 'Xiaomi (Mi Body Scale / Zepp Life)',
    colunas: {
      data: ['time', 'date', 'data'],
      peso: ['weight', 'peso'],
      gordura: ['bodyfat', 'fat'],
      musculo: ['muscle'],
      visceral: ['visceralfat', 'visceral'],
      agua: ['bodywater', 'water'],
      osso: ['bonemass', 'bone'],
      tmb: ['bmr', 'basalmetabolism'],
      imc: ['bmi'],
    },
  },
  {
    id: 'omron',
    nome: 'Omron (Omron Connect)',
    colunas: {
      data: ['data', 'date'],
      peso: ['peso', 'weight'],
      gordura: ['gorduracorporal', 'bodyfat'],
      musculo: ['musculoesqueletico', 'skeletalmuscle'],
      visceral: ['gorduravisceral', 'visceralfat'],
      tmb: ['metabolismoemrepouso', 'restingmetabolism'],
      imc: ['imc', 'bmi'],
    },
  },
  {
    id: 'inbody',
    nome: 'InBody (LookinBody)',
    colunas: {
      data: ['datetime', 'data', 'date'],
      peso: ['weight', 'peso'],
      gordura: ['percentbodyfat', 'pbf', 'percentualdegordura'],
      musculo: ['skeletalmusclemass', 'smm', 'massamuscularesqueletica'],
      visceral: ['visceralfatlevel', 'niveldegordura'],
      tmb: ['basalmetabolicrate', 'bmr'],
      agua: ['totalbodywater', 'aguacorporaltotal'],
      imc: ['bmi', 'imc'],
    },
  },
  { id: 'generico', nome: 'Outra (escolher as colunas)', colunas: {} },
];

/** Nomes genéricos, usados quando o perfil da marca não reconhece a coluna. */
const COMUNS: Record<CampoImport, string[]> = {
  data: ['date', 'data', 'datetime', 'time', 'horario', 'dia'],
  visceral: ['visceral'],
  tmb: ['bmr', 'basal', 'restingmetabolism', 'metabolismo', 'tmb'],
  osso: ['bone', 'osso', 'ossea'],
  agua: ['water', 'agua', 'hydration', 'hidratacao'],
  musculo: ['muscle', 'musculo', 'muscular', 'smm'],
  gordura: ['bodyfat', 'fatmass', 'fatratio', 'fat', 'gordura', 'pbf'],
  imc: ['bmi', 'imc'],
  cintura: ['waist', 'cintura', 'abdomen', 'abdominal'],
  peso: ['weight', 'peso', 'bodyweight'],
};

/** Ordem em que as colunas são atribuídas: os nomes mais específicos antes (ex.: "visceral fat" antes de "fat"). */
const ORDEM: readonly CampoImport[] = ['data', 'visceral', 'tmb', 'osso', 'agua', 'musculo', 'gordura', 'imc', 'cintura', 'peso'];

/** Campo → índice da coluna no arquivo. */
export type Mapeamento = Partial<Record<CampoImport, number>>;

export interface ExameImportado {
  /** yyyy-mm-dd; um exame por dia (o último do dia vale). */
  data: string;
  medidas: MedidasExame;
}

export interface ResultadoImport {
  exames: ExameImportado[];
  /** Linhas sem data válida ou sem nenhuma medida válida. */
  ignoradas: number;
}

/** Minúsculas, sem acento nem pontuação: "Gordura Corporal (%)" → "gordurascorporal"... → "gorduracorporal". */
export function normalizarColuna(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** CSV simples: aspas, vírgula, ponto e vírgula ou tabulação (detectado na primeira linha), BOM e quebras do Windows. */
export function lerCsv(texto: string): string[][] {
  const t = texto.replace(/^\uFEFF/, '');
  const primeira = t.split(/\r?\n/, 1)[0] ?? '';
  const sep = [';', '\t', ','].map((s) => [s, primeira.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = '';
  let aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) {
      linha.push(campo);
      campo = '';
    }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      linha.push(campo);
      campo = '';
      if (linha.some((x) => x.trim() !== '')) linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  linha.push(campo);
  if (linha.some((x) => x.trim() !== '')) linhas.push(linha);
  return linhas;
}

/** "1.234,5", "20,5", "20.5 %", "62 kg" → número; vazio ou texto → null. */
export function numero(texto: string | undefined): number | null {
  if (texto === undefined) return null;
  let t = texto.trim().replace(/[^\d.,-]/g, '');
  if (!/\d/.test(t)) return null;
  const v = t.lastIndexOf(','), p = t.lastIndexOf('.');
  if (v >= 0 && p >= 0) t = v > p ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else if (v >= 0) t = t.replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const dois = (n: number) => String(n).padStart(2, '0');
const iso = (a: number, m: number, d: number) => {
  const ok = m >= 1 && m <= 12 && d >= 1 && d <= 31 && a >= 1990 && a <= 2100;
  return ok ? `${a}-${dois(m)}-${dois(d)}` : null;
};

/** yyyy-mm-dd, dd/mm/aaaa (padrão do Brasil; mm/dd só quando o dia passa de 12) ou segundos/milissegundos desde 1970. */
export function lerData(texto: string | undefined): string | null {
  const t = (texto ?? '').trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(t);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(t);
  if (m) return +m[2] > 12 && +m[1] <= 12 ? iso(+m[3], +m[1], +m[2]) : iso(+m[3], +m[2], +m[1]);
  if (/^\d{10}(\d{3})?$/.test(t)) {
    const d = new Date(t.length === 10 ? +t * 1000 : +t);
    return iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
  return null;
}

/** Sugere o mapeamento pelo nome das colunas: primeiro os nomes da marca, depois os genéricos. */
export function sugerirMapeamento(cabecalho: string[], balanca: Balanca): Mapeamento {
  const norm = cabecalho.map(normalizarColuna);
  const mapa: Mapeamento = {};
  const usada = new Set<number>();
  for (const campo of ORDEM) {
    for (const nomes of [balanca.colunas[campo] ?? [], COMUNS[campo]]) {
      const i = norm.findIndex((c, k) => !usada.has(k) && nomes.some((n) => (campo === 'peso' ? c.startsWith(n) : c.includes(n))));
      if (i >= 0) {
        mapa[campo] = i;
        usada.add(i);
        break;
      }
    }
  }
  return mapa;
}

/** A marca cujo perfil reconhece mais colunas (a "genérica" quando nenhuma se destaca). */
export function detectarBalanca(cabecalho: string[]): Balanca {
  const norm = cabecalho.map(normalizarColuna);
  let melhor: { b: Balanca; n: number } = { b: BALANCAS[BALANCAS.length - 1], n: 1 };
  for (const b of BALANCAS) {
    const n = Object.values(b.colunas).filter((nomes) => nomes.some((x) => norm.some((c) => c.includes(x)))).length;
    if (n > melhor.n) melhor = { b, n };
  }
  return melhor.b;
}

type Unidade = 'pct' | 'kg' | 'lb' | '';

function unidadeDe(cabecalho: string): Unidade {
  const t = cabecalho.toLowerCase();
  if (/%|percent|\bratio\b|\bpct\b/.test(t)) return 'pct';
  if (/\blb\b|lbs|pound/.test(t)) return 'lb';
  if (/\bkg\b|\(kg\)|quilo/.test(t)) return 'kg';
  return '';
}

const arred = (v: number, casas: number) => Math.round(v * 10 ** casas) / 10 ** casas;

const faixa = (min: number, max: number) => (v: number | null) => (v !== null && v >= min && v <= max ? v : null);
const LIMITES: Record<Exclude<CampoImport, 'data'>, (v: number | null) => number | null> = {
  peso: faixa(20, 400),
  gordura: faixa(2, 70),
  musculo: faixa(5, 100),
  visceral: faixa(1, 30),
  tmb: faixa(500, 5000),
  agua: faixa(20, 80),
  osso: faixa(0.5, 10),
  imc: faixa(8, 80),
  cintura: faixa(40, 250),
};

/**
 * Lê o arquivo e monta um exame por dia. Converte as unidades que variam entre marcas: gordura e água em kg viram %
 * (pelo peso do dia), músculo e osso em % viram kg, libras viram quilos. Valores fora da faixa plausível são descartados.
 */
export function importarBalanca(linhas: string[][], mapa: Mapeamento): ResultadoImport {
  const [cab = [], ...dados] = linhas;
  const unid = (campo: CampoImport): Unidade => (mapa[campo] === undefined ? '' : unidadeDe(cab[mapa[campo]!] ?? ''));
  const porDia = new Map<string, MedidasExame>();
  let ignoradas = 0;
  for (const l of dados) {
    const data = mapa.data === undefined ? null : lerData(l[mapa.data]);
    if (!data) {
      ignoradas++;
      continue;
    }
    const bruto = (c: CampoImport) => (mapa[c] === undefined ? null : numero(l[mapa[c]!]));
    const kg = (c: CampoImport) => {
      const v = bruto(c);
      return v !== null && unid(c) === 'lb' ? v * 0.45359237 : v;
    };
    const peso = kg('peso');
    const medidas: MedidasExame = {};
    const por = (c: Exclude<CampoImport, 'data'>, v: number | null, casas: number) => {
      const ok = LIMITES[c](v === null ? null : arred(v, casas));
      if (ok !== null) medidas[c] = ok;
    };
    por('peso', peso, 1);
    for (const c of ['gordura', 'agua'] as const) {
      const v = bruto(c);
      // Em kg (ou lb), vira % do peso; sem unidade, é %.
      const emMassa = unid(c) === 'kg' || unid(c) === 'lb';
      por(c, v === null ? null : emMassa ? (peso ? ((unid(c) === 'lb' ? v * 0.45359237 : v) / peso) * 100 : null) : v, 1);
    }
    for (const c of ['musculo', 'osso'] as const) {
      const v = kg(c);
      // Em %, vira kg do peso; sem unidade, é kg.
      por(c, v === null ? null : unid(c) === 'pct' ? (peso ? (v * peso) / 100 : null) : v, 1);
    }
    por('visceral', bruto('visceral'), 0);
    por('tmb', bruto('tmb'), 0);
    por('imc', bruto('imc'), 1);
    por('cintura', bruto('cintura'), 1);
    if (Object.keys(medidas).length === 0) {
      ignoradas++;
      continue;
    }
    // Vários registros no mesmo dia: o último do arquivo vale; campos que ele não traz ficam dos anteriores.
    porDia.set(data, { ...(porDia.get(data) ?? {}), ...medidas });
  }
  const exames = [...porDia].map(([data, medidas]) => ({ data, medidas })).sort((a, b) => a.data.localeCompare(b.data));
  return { exames, ignoradas };
}

/** Garante que `MEDIDAS` e o importador falam das mesmas medidas (usado nos testes). */
export const CHAVES_DE_MEDIDAS = MEDIDAS.map((m) => m.chave);
