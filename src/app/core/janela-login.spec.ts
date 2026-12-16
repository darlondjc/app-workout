import { JanelaLogin } from './janela-login';

describe('JanelaLogin', () => {
  const original = window.open;
  let janela: { closed: boolean; focus: jasmine.Spy };
  let abertas: number;
  let falso: typeof window.open;

  beforeEach(() => {
    janela = { closed: false, focus: jasmine.createSpy('focus') };
    abertas = 0;
    falso = () => {
      abertas++;
      return janela as unknown as Window;
    };
    window.open = falso;
  });
  afterEach(() => (window.open = original));

  it('com a janela aberta, o segundo pedido só a traz para a frente', async () => {
    const j = new JanelaLogin();
    let terminar!: () => void;
    const primeiro = j.abrir(() => {
      window.open();
      return new Promise<void>((r) => (terminar = r));
    });
    const acao = jasmine.createSpy('acao');
    await j.abrir(acao);
    expect(acao).not.toHaveBeenCalled();
    expect(janela.focus).toHaveBeenCalledTimes(1);
    expect(abertas).toBe(1);
    terminar();
    await primeiro;
  });

  it('janela fechada: abre outra na hora, sem esperar a tentativa anterior acabar', async () => {
    const j = new JanelaLogin();
    void j.abrir(() => {
      window.open();
      return new Promise<void>(() => undefined);
    });
    janela.closed = true;
    await j.abrir(async () => void window.open());
    expect(abertas).toBe(2);
  });

  it('clique repetido antes de a janela existir não dispara outro login', async () => {
    const j = new JanelaLogin();
    void j.abrir(() => new Promise<void>(() => undefined));
    const acao = jasmine.createSpy('acao');
    await j.abrir(acao);
    expect(acao).not.toHaveBeenCalled();
  });

  it('devolve o window.open original, abrindo janela ou falhando antes', async () => {
    const j = new JanelaLogin();
    await j.abrir(async () => void window.open());
    expect(window.open).toBe(falso);
    janela.closed = true;
    await expectAsync(j.abrir(() => Promise.reject(new Error('sem rede')))).toBeRejected();
    expect(window.open).toBe(falso);
    const acao = jasmine.createSpy('acao').and.resolveTo();
    await j.abrir(acao);
    expect(acao).toHaveBeenCalled();
  });
});
