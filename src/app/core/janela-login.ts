/**
 * Guarda a janela do login por popup, para um novo clique trazê-la para a frente em vez de abrir outra.
 * O Firebase não expõe a janela, então ela é capturada no `window.open` que ele faz.
 */
export class JanelaLogin {
  private janela: Window | null = null;
  private abrindo = false;

  async abrir(acao: () => Promise<unknown>): Promise<void> {
    if (this.abrindo) return;
    if (this.janela && !this.janela.closed) {
      this.janela.focus();
      return;
    }
    const original = window.open;
    const espiao: typeof window.open = (...args) => {
      window.open = original;
      this.abrindo = false;
      return (this.janela = original.call(window, ...args));
    };
    window.open = espiao;
    this.abrindo = true;
    try {
      await acao();
    } finally {
      // Só se o Firebase falhou antes de abrir a janela.
      if (window.open === espiao) {
        window.open = original;
        this.abrindo = false;
      }
    }
  }
}
