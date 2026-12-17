import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, output, viewChild } from '@angular/core';
import { ExerciseService } from './exercise.service';

/** Velocidade da rolagem automática (px por segundo) e quanto tempo ela espera depois que a pessoa mexe. */
const VELOCIDADE = 28;
const ESPERA_MS = 2500;
/** A rolagem automática só vale com 5 ou mais fotos: com menos, a lista já cabe na tela. */
const MINIMO_PARA_ANDAR = 5;

/**
 * Fotos dos exercícios do treino numa faixa horizontal. Ela anda sozinha e dá a volta, mas a pessoa pode arrastar
 * com o dedo (a rolagem automática espera uns segundos e retoma). Tocar abre a lista dos exercícios.
 */
@Component({
  selector: 'app-faixa-exercicios',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #rolagem
      class="faixa"
      role="button"
      tabindex="0"
      aria-haspopup="dialog"
      aria-label="Ver exercícios do treino de hoje"
      (click)="abrir.emit()"
      (keydown.enter)="abrir.emit()"
      (keydown.space)="$event.preventDefault(); abrir.emit()"
      (pointerdown)="tocando = true"
      (pointerup)="soltar()"
      (pointercancel)="soltar()"
      (wheel)="mexeu()"
      (scroll)="aoRolar()"
    >
      <div class="trilho">
        @for (id of ids(); track id) {
          <img [src]="exercicios.miniatura(id)" alt="" loading="lazy" />
        }
        @if (anda()) {
          @for (id of ids(); track id) {
            <img [src]="exercicios.miniatura(id)" alt="" loading="lazy" aria-hidden="true" class="copia" />
          }
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: block; position: relative; flex: 1 1 76px; min-height: 56px; max-height: 170px; }
    .faixa {
      position: absolute; inset: 0; overflow-x: auto; overflow-y: hidden; border-radius: 12px; cursor: pointer;
      scrollbar-width: none; -webkit-overflow-scrolling: touch; overscroll-behavior-x: contain;
      mask-image: linear-gradient(to right, transparent, #000 6%, #000 94%, transparent);
      -webkit-mask-image: linear-gradient(to right, transparent, #000 6%, #000 94%, transparent);
    }
    .faixa::-webkit-scrollbar { display: none; }
    .trilho { display: flex; gap: 8px; width: max-content; height: 100%; }
    img { height: 100%; width: auto; aspect-ratio: 1; flex: none; border-radius: 12px; border: 1px solid rgba(255, 255, 255, 0.4); object-fit: cover; background: var(--img-fundo); }
    @media (prefers-reduced-motion: reduce) { .copia { display: none; } }
  `,
})
export class FaixaExercicios {
  /** Ids dos exercícios, na ordem do treino. */
  readonly ids = input.required<string[]>();
  readonly abrir = output<void>();

  protected readonly exercicios = inject(ExerciseService);
  private readonly rolagem = viewChild.required<ElementRef<HTMLElement>>('rolagem');
  protected readonly anda = computed(() => this.ids().length >= MINIMO_PARA_ANDAR && !this.menosMovimento());

  protected tocando = false;
  private posicao = 0;
  private esperado = 0;
  private ultimaMexida = 0;
  private quadro = 0;

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      let anterior = performance.now();
      const passo = (agora: number) => {
        const el = this.rolagem().nativeElement;
        const dt = Math.min(agora - anterior, 100) / 1000;
        anterior = agora;
        if (this.anda() && !this.tocando && agora - this.ultimaMexida > ESPERA_MS && !document.hidden) {
          const metade = el.scrollWidth / 2;
          this.posicao += VELOCIDADE * dt;
          if (metade > 0 && this.posicao >= metade) this.posicao -= metade;
          this.esperado = Math.round(this.posicao);
          el.scrollLeft = this.esperado;
        } else {
          this.posicao = el.scrollLeft;
        }
        this.quadro = requestAnimationFrame(passo);
      };
      this.quadro = requestAnimationFrame(passo);
    });
    destroy.onDestroy(() => cancelAnimationFrame(this.quadro));
  }

  private menosMovimento(): boolean {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  protected mexeu(): void {
    this.ultimaMexida = performance.now();
  }

  protected soltar(): void {
    this.tocando = false;
    this.mexeu();
  }

  /** Rolagem que não foi a automática (dedo, roda do mouse, inércia): a automática espera. */
  protected aoRolar(): void {
    if (Math.abs(this.rolagem().nativeElement.scrollLeft - this.esperado) > 1) this.mexeu();
  }
}
