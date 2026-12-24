import { Injectable, signal } from '@angular/core';

export interface AcaoAviso {
  rotulo: string;
  executar: () => void;
}

/** Define o ícone: confirmação de algo feito, explicação, ou erro e proibição. */
export type TipoAviso = 'ok' | 'info' | 'erro';

export interface Aviso {
  texto: string;
  tipo: TipoAviso;
  acao?: AcaoAviso;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly aviso = signal<Aviso | null>(null);
  private timer?: ReturnType<typeof setTimeout>;

  /** Confirmação. Com `acao` (por exemplo, Desfazer), o aviso fica mais tempo na tela para dar tempo de tocar. */
  mostrar(texto: string, acao?: AcaoAviso): void {
    this.abrir(acao ? { texto, tipo: 'ok', acao } : { texto, tipo: 'ok' });
  }

  /** Explica um gesto ou uma situação. */
  informar(texto: string): void {
    this.abrir({ texto, tipo: 'info' });
  }

  /** Algo não pôde ser feito. */
  recusar(texto: string): void {
    this.abrir({ texto, tipo: 'erro' });
  }

  private abrir(aviso: Aviso): void {
    clearTimeout(this.timer);
    this.aviso.set(aviso);
    this.timer = setTimeout(() => this.aviso.set(null), aviso.acao ? 6000 : 2600);
  }

  /** Executa a ação do aviso e o fecha. */
  agir(): void {
    const acao = this.aviso()?.acao;
    clearTimeout(this.timer);
    this.aviso.set(null);
    acao?.executar();
  }
}
