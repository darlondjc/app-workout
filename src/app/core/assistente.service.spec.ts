import { RESPOSTA_ALERTA } from './assistente-contexto';
import { AssistenteService } from './assistente.service';

async function juntar(g: AsyncGenerator<string>): Promise<string> {
  let t = '';
  for await (const p of g) t += p;
  return t;
}

describe('AssistenteService', () => {
  const svc = new AssistenteService();

  it('sintoma de alerta recebe o encaminhamento de urgência, mesmo no modo teste', async () => {
    if (!svc.modoTeste) return pending('só vale no modo teste');
    expect(await juntar(svc.perguntar([], 'estou com dor no peito e falta de ar'))).toBe(RESPOSTA_ALERTA);
  });

  it('pergunta comum no modo teste recebe a resposta de exemplo, não a de urgência', async () => {
    if (!svc.modoTeste) return pending('só vale no modo teste');
    const r = await juntar(svc.perguntar([], 'Quanto descansar entre as séries?'));
    expect(r).not.toBe(RESPOSTA_ALERTA);
    expect(r).toContain('segundos');
  });
});
