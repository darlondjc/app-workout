import { SUGESTOES, respostaDeExemplo, respostaEmPedacos } from './assistente-teste';

describe('assistente-teste', () => {
  it('toda pergunta sugerida tem resposta própria (não cai na genérica)', () => {
    const generica = respostaDeExemplo('pergunta qualquer fora da lista');
    for (const p of [...SUGESTOES.exercicio, ...SUGESTOES.ficha, ...SUGESTOES.geral]) {
      expect(respostaDeExemplo(p)).not.toBe(generica);
    }
  });

  it('ignora acento, maiúscula e espaços ao reconhecer a pergunta', () => {
    expect(respostaDeExemplo('  QUANTO descansar entre as SERIES?  ')).toBe(respostaDeExemplo('Quanto descansar entre as séries?'));
  });

  it('pergunta fora da lista recebe o aviso de que é exemplo', () => {
    expect(respostaDeExemplo('qual a capital da França?')).toContain('resposta de exemplo');
  });

  it('devolve o texto inteiro em pedaços, na ordem', async () => {
    const texto = 'um dois três quatro cinco seis sete';
    let junto = '';
    let pedacos = 0;
    for await (const p of respostaEmPedacos(texto, 0)) {
      junto += p;
      pedacos++;
    }
    expect(junto).toBe(texto);
    expect(pedacos).toBeGreaterThan(1);
  });
});
