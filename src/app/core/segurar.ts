import { Directive, booleanAttribute, ElementRef, OnDestroy, inject, input, output } from '@angular/core';
import { ToastService } from './toast.service';

export const TEMPO_SEGURAR = 500;
/** Arrastar mais que isto é rolagem ou esbarrão, não intenção de acionar. */
const FOLGA = 12;

/**
 * Botão que só age se for segurado, para evitar toque acidental. Um toque curto explica o gesto.
 * Teclado e leitor de tela (clique sem ponteiro) continuam acionando direto. Com `appSegurar` falso,
 * é um botão comum.
 */
@Directive({
  selector: 'button[appSegurar]',
  host: {
    '[class.segurar]': 'appSegurar()',
    '[class.segurando]': 'segurando',
    '[attr.data-segurando]': 'rotuloSegurando()',
    '(pointerdown)': 'apertou($event)',
    '(pointermove)': 'moveu($event)',
    '(pointerup)': 'soltou()',
    '(pointercancel)': 'cancelar()',
    '(pointerleave)': 'cancelar()',
    '(click)': 'clicou($event)',
  },
})
export class Segurar implements OnDestroy {
  readonly appSegurar = input(true, { transform: booleanAttribute });
  /** Texto que cobre o do botão enquanto o dedo está nele ("Concluindo…"), sem mudar o tamanho. */
  readonly rotuloSegurando = input('Confirmando…');
  readonly segurado = output<void>();

  private readonly toast = inject(ToastService);
  private readonly el = inject<ElementRef<HTMLButtonElement>>(ElementRef);
  protected segurando = false;
  private timer?: ReturnType<typeof setTimeout>;
  private inicio = { x: 0, y: 0 };
  /** O clique que o navegador dispara ao soltar, depois de o gesto já ter agido, é ignorado. */
  private jaAgiu = false;

  protected apertou(e: PointerEvent): void {
    this.cancelar();
    this.jaAgiu = false;
    if (!this.appSegurar() || e.button !== 0) return;
    this.inicio = { x: e.clientX, y: e.clientY };
    this.marcar(true);
    this.timer = setTimeout(() => {
      this.cancelar();
      this.jaAgiu = true;
      navigator.vibrate?.(30);
      this.segurado.emit();
    }, TEMPO_SEGURAR);
  }

  protected moveu(e: PointerEvent): void {
    if (this.timer && Math.hypot(e.clientX - this.inicio.x, e.clientY - this.inicio.y) > FOLGA) this.cancelar();
  }

  /** Soltou antes da hora: foi um toque curto. */
  protected soltou(): void {
    if (!this.timer) return;
    this.cancelar();
    this.toast.informar('Segure o botão para confirmar');
  }

  protected cancelar(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.marcar(false);
  }

  protected clicou(e: MouseEvent): void {
    const porPonteiro = e.detail > 0;
    if (this.jaAgiu && porPonteiro) {
      this.jaAgiu = false;
      return;
    }
    if (!this.appSegurar() || !porPonteiro) this.segurado.emit();
  }

  /** Classe aplicada na hora: o app não depende de um novo ciclo de tela para mostrar o preenchimento. */
  private marcar(v: boolean): void {
    this.segurando = v;
    this.el.nativeElement.classList.toggle('segurando', v);
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }
}
