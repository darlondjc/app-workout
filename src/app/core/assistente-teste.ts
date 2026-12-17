import { normalizar } from './exercise.service';

/** Perguntas prontas de cada situação da conversa. No modo teste, cada uma tem uma resposta de exemplo logo abaixo. */
export const SUGESTOES = {
  exercicio: ['Como executar corretamente?', 'Quais os erros mais comuns?', 'Como evitar lesão neste exercício?', 'Quantas séries e repetições fazer?'],
  ficha: ['Esse treino está equilibrado?', 'Quanto tempo ele deve durar?', 'Como aquecer antes dele?', 'Como encurtar se eu estiver com pouco tempo?'],
  geral: ['Como organizar a divisão dos treinos na semana?', 'Quanto descansar entre as séries?', 'Quando aumentar a carga?', 'Dor muscular depois do treino é normal?'],
};

const EXEMPLOS: [string, string][] = [
  ['Como executar corretamente?', 'Comece com uma carga leve para aprender o movimento. Mantenha a coluna neutra, o abdômen firme e os ombros longe das orelhas. Desça de forma controlada, sem balançar o corpo, e suba expirando. Se precisar roubar no movimento, a carga está alta demais.'],
  ['Quais os erros mais comuns?', 'Os mais comuns são carga acima do que você controla, amplitude curta, pressa na descida e perder a postura no fim da série. Grave um vídeo de lado ou peça a alguém para observar: ajustar um detalhe por vez rende mais do que tentar corrigir tudo de uma vez.'],
  ['Como evitar lesão neste exercício?', 'Aqueça com uma ou duas séries leves, aumente a carga aos poucos e pare a série quando a técnica começar a falhar. Desconforto muscular é esperado, mas dor aguda, pontada ou formigamento não: nesse caso pare e procure um profissional de saúde.'],
  ['Quantas séries e repetições fazer?', 'Para ganhar força e massa, o comum é de 3 a 4 séries de 6 a 12 repetições, parando 1 ou 2 repetições antes da falha. Descanse de 60 a 120 segundos entre as séries. Ajuste conforme seu nível e a recuperação.'],
  ['Esse treino está equilibrado?', 'Pela ordem dos exercícios, ele começa pelos movimentos maiores e termina nos menores, que é uma boa lógica. Vale conferir se a quantidade de séries por músculo está parecida ao longo da semana, para nenhum grupo ficar muito atrás dos outros.'],
  ['Quanto tempo ele deve durar?', 'Um treino com poucos exercícios costuma levar de 45 a 70 minutos, contando o aquecimento e os descansos de 60 a 90 segundos. Se estiver passando muito disso, o descanso entre as séries geralmente é o que mais pesa.'],
  ['Como aquecer antes dele?', 'Faça 5 minutos de cardio leve e mobilidade das articulações que você vai usar. Depois, na primeira carga do treino, faça uma ou duas séries leves, com metade do peso, antes das séries de verdade.'],
  ['Como encurtar se eu estiver com pouco tempo?', 'Mantenha os exercícios principais e reduza o volume dos menores: tire uma série de cada ou corte o último exercício. Descansar menos entre as séries também ajuda, desde que a técnica continue boa.'],
  ['Como organizar a divisão dos treinos na semana?', 'Com 3 dias, o treino de corpo inteiro ou um ABC simples funciona bem. Com 4 a 5 dias, divida por grupos, deixando pelo menos 48 horas antes de treinar o mesmo músculo de novo. A melhor divisão é a que você consegue manter.'],
  ['Quanto descansar entre as séries?', 'Em exercícios mais pesados e multiarticulares, de 90 segundos a 3 minutos. Em exercícios menores ou isoladores, de 45 a 90 segundos. Se a série seguinte cai muito de rendimento, o descanso está curto.'],
  ['Quando aumentar a carga?', 'Quando você completar todas as séries no topo da faixa de repetições, com boa técnica e ainda com uma ou duas repetições sobrando, aumente a carga em pequenos passos, algo entre 2% e 5%.'],
  ['Dor muscular depois do treino é normal?', 'Uma dor muscular difusa, que aparece de 24 a 48 horas depois e melhora em poucos dias, é comum, principalmente quando se muda o treino. Dor aguda, localizada em articulação, inchaço ou que não melhora é motivo para parar e procurar um profissional de saúde.'],
];

const GENERICA = 'Esta é uma resposta de exemplo do modo teste: ainda não estou conectado a uma IA. Toque em uma das perguntas sugeridas para ver como as respostas vão aparecer. Dúvidas sobre dor ou lesão devem sempre ser levadas a um profissional de saúde.';

/** Resposta pronta para a pergunta (as sugeridas têm resposta própria; qualquer outra recebe um aviso de que é exemplo). */
export function respostaDeExemplo(pergunta: string): string {
  const chave = normalizar(pergunta);
  return EXEMPLOS.find(([p]) => normalizar(p) === chave)?.[1] ?? GENERICA;
}

/** Devolve a resposta aos pedaços, com uma pequena pausa, para a tela parecer a de uma IA respondendo. */
export async function* respostaEmPedacos(texto: string, pausaMs = 35): AsyncGenerator<string> {
  const palavras = texto.split(/(?<=\s)/);
  for (let i = 0; i < palavras.length; i += 3) {
    await new Promise((r) => setTimeout(r, pausaMs));
    yield palavras.slice(i, i + 3).join('');
  }
}
