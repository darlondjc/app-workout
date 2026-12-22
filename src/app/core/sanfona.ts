import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

/** Seção que abre e fecha com animação de altura (o `<details>` não anima em todos os navegadores). */
@Component({
  selector: 'app-sanfona',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="titulo" [attr.aria-expanded]="aberta()" (click)="aberta.set(!aberta())">
      <span class="seta" aria-hidden="true">›</span>{{ titulo() }}
    </button>
    <div class="area" [class.area--aberta]="aberta()" [attr.inert]="aberta() ? null : ''">
      <div class="conteudo"><ng-content /></div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .titulo { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 44px; padding: 0; border: 0; background: none; color: var(--ink); font: inherit; font-size: 14px; font-weight: 700; text-align: left; }
    .seta { font-size: 20px; line-height: 1; transition: transform 0.25s ease; }
    .titulo[aria-expanded='true'] .seta { transform: rotate(90deg); }
    .area { display: grid; grid-template-rows: 0fr; visibility: hidden; transition: grid-template-rows 0.3s ease, visibility 0.3s; }
    .area--aberta { grid-template-rows: 1fr; visibility: visible; }
    .conteudo { min-height: 0; overflow: hidden; }
    @media (prefers-reduced-motion: reduce) { .area, .seta { transition: none; } }
  `,
})
export class Sanfona {
  readonly titulo = input.required<string>();
  protected readonly aberta = signal(false);
}
