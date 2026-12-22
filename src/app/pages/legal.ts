import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { NavegacaoService } from '../core/navegacao.service';

const TEXTOS = {
  privacidade: {
    titulo: 'Política de Privacidade',
    itens: [
      'Suas fichas e treinos ficam no seu aparelho. Se você entrar na conta, eles também são guardados na nuvem para voltar em qualquer aparelho.',
      'Guardamos o nome, o e-mail e a foto que o Google ou o e-mail informam ao entrar, e o que você registra no app (fichas, treinos, peso e fotos de treino).',
      'Só quem está nos seus grupos vê o que você compartilha. Não vendemos seus dados nem usamos anúncios.',
      'Para apagar sua conta e seus dados, fale com a gente pelo contato do app.',
    ],
  },
  termos: {
    titulo: 'Termos de Uso',
    itens: [
      'O App Workout ajuda a montar fichas e registrar treinos. Ele não substitui orientação de um profissional de educação física ou de saúde.',
      'Treine dentro dos seus limites e procure um médico antes de começar ou mudar a rotina de exercícios.',
      'Você é responsável pelo que publica nos grupos e deve respeitar as outras pessoas.',
      'Podemos atualizar o app e estes termos; avisaremos nas novidades do app.',
    ],
  },
} as const;

/** Textos curtos de Privacidade e Termos, abertos pelo rodapé do login e pelo Perfil. */
@Component({
  selector: 'app-legal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="legal">
      <button type="button" class="voltar" (click)="nav.voltar('/entrar')">← Voltar</button>
      <h1>{{ texto().titulo }}</h1>
      @for (i of texto().itens; track i) {
        <p>{{ i }}</p>
      }
    </article>
  `,
  styles: `
    .legal {
      max-width: 560px;
      margin: 0 auto;
      padding: 24px 20px calc(32px + env(safe-area-inset-bottom));
      display: flex;
      flex-direction: column;
      gap: 14px;
      line-height: 1.5;
    }
    h1 {
      font-family: var(--font-display);
      font-size: 26px;
    }
    .voltar {
      align-self: flex-start;
      padding: 0;
      border: 0;
      background: none;
      font: inherit;
      cursor: pointer;
      color: var(--accent-ink);
      min-height: 44px;
      display: inline-flex;
      align-items: center;
    }
  `,
})
export class Legal {
  protected readonly nav = inject(NavegacaoService);
  readonly tipo = input.required<'privacidade' | 'termos'>();
  protected texto() {
    return TEXTOS[this.tipo()];
  }
}
