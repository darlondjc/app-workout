import { BALANCAS, CHAVES_DE_MEDIDAS, detectarBalanca, importarBalanca, lerCsv, lerData, numero, sugerirMapeamento } from './importar-balanca';

const balanca = (id: string) => BALANCAS.find((b) => b.id === id)!;

describe('importar balança', () => {
  it('há pelo menos três marcas além da escolha manual', () => {
    expect(BALANCAS.filter((b) => b.id !== 'generico').length).toBeGreaterThanOrEqual(3);
  });

  it('lê CSV com vírgula, ponto e vírgula, aspas e BOM', () => {
    expect(lerCsv('\uFEFFa,b\r\n1,"x,y"\r\n')).toEqual([['a', 'b'], ['1', 'x,y']]);
    expect(lerCsv('Data;Peso\n01/02/2024;70,5')).toEqual([['Data', 'Peso'], ['01/02/2024', '70,5']]);
  });

  it('lê números em formato brasileiro e americano', () => {
    expect(numero('70,5')).toBe(70.5);
    expect(numero('1.234,5')).toBe(1234.5);
    expect(numero('1,234.5')).toBe(1234.5);
    expect(numero('20.5 %')).toBe(20.5);
    expect(numero('')).toBeNull();
    expect(numero('abc')).toBeNull();
  });

  it('lê datas ISO, dd/mm/aaaa e epoch', () => {
    expect(lerData('2024-05-03 07:41:12')).toBe('2024-05-03');
    expect(lerData('03/05/2024 07:41')).toBe('2024-05-03');
    expect(lerData('05/13/2024')).toBe('2024-05-13');
    expect(lerData('1714722000')).toMatch(/^2024-05-0[3-4]$/);
    expect(lerData('ontem')).toBeNull();
  });

  it('Withings: gordura e músculo em kg viram % e kg', () => {
    const csv = lerCsv('Date,Weight (kg),Fat mass (kg),Muscle mass (kg),Bone mass (kg),Hydration (kg)\n2024-05-03 07:41:12,80,16,35,3,44');
    expect(detectarBalanca(csv[0]).id).toBe('withings');
    const r = importarBalanca(csv, sugerirMapeamento(csv[0], balanca('withings')));
    expect(r.exames).toEqual([{ data: '2024-05-03', medidas: { peso: 80, gordura: 20, musculo: 35, osso: 3, agua: 55 } }]);
  });

  it('Omron em português: músculo esquelético em % vira kg', () => {
    const csv = lerCsv('Data;Peso (kg);Gordura corporal (%);Músculo esquelético (%);Gordura visceral;Metabolismo em repouso (kcal);IMC\n03/05/2024;80,0;22,5;32,5;9;1750;26,1');
    expect(detectarBalanca(csv[0]).id).toBe('omron');
    const r = importarBalanca(csv, sugerirMapeamento(csv[0], balanca('omron')));
    expect(r.exames[0].medidas).toEqual({ peso: 80, gordura: 22.5, musculo: 26, visceral: 9, tmb: 1750, imc: 26.1 });
  });

  it('Xiaomi: visceral não é confundida com gordura, e o último registro do dia vale', () => {
    const csv = lerCsv('time,weight,bodyFat,visceralFat,bmr,muscle\n2024-05-03 07:00,80,21,8,1700,40\n2024-05-03 20:00,81,22,9,1710,40.5\n2024-05-04 07:00,79,20,8,1690,40');
    const mapa = sugerirMapeamento(csv[0], balanca('xiaomi'));
    expect(mapa.gordura).toBe(2);
    expect(mapa.visceral).toBe(3);
    const r = importarBalanca(csv, mapa);
    expect(r.exames.map((e) => e.data)).toEqual(['2024-05-03', '2024-05-04']);
    expect(r.exames[0].medidas).toEqual({ peso: 81, gordura: 22, visceral: 9, tmb: 1710, musculo: 40.5 });
  });

  it('libras viram quilos (70 lb = 31,8 kg), e valores absurdos e linhas sem data são ignorados', () => {
    const csv = lerCsv('Date,Weight (lb),Body fat (%)\n2024-05-03,176.37,20\nxx,70,20\n2024-05-05,70,999');
    const r = importarBalanca(csv, sugerirMapeamento(csv[0], balanca('generico')));
    expect(r.exames).toEqual([{ data: '2024-05-03', medidas: { peso: 80, gordura: 20 } }, { data: '2024-05-05', medidas: { peso: 31.8 } }]);
    expect(r.ignoradas).toBe(1);
  });

  it('o professor pode corrigir o mapeamento sugerido', () => {
    const csv = lerCsv('Quando,Kg,Gord\n2024-05-03,80,20');
    expect(importarBalanca(csv, { data: 0 }).exames).toEqual([]);
    const r = importarBalanca(csv, { data: 0, peso: 1, gordura: 2 });
    expect(r.exames[0].medidas).toEqual({ peso: 80, gordura: 20 });
  });

  it('as medidas do app (gordura, músculo, visceral, cintura, TMB) são todas importáveis', () => {
    expect(CHAVES_DE_MEDIDAS.every((c) => ['gordura', 'musculo', 'visceral', 'cintura', 'tmb'].includes(c))).toBeTrue();
  });
});
