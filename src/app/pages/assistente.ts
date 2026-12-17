import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { contextoExercicio, contextoFicha } from '../core/assistente-contexto';
import { AssistenteService, Mensagem } from '../core/assistente.service';
import { ExerciseService } from '../core/exercise.service';
import { NavegacaoService } from '../core/navegacao.service';
import { PlanService } from '../core/plan.service';
import { Icon } from '../core/icon';

/** Protótipo do assistente: tira dúvidas de treino, com o exercício aberto como contexto (quando vier do endereço). */
@Component({
  selector: 'app-assistente',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="topo">
      <button type="button" class="voltar" (click)="voltar()" aria-label="Voltar">
        <app-icon name="back" [size]="22" [stroke]="2.2" />
      </button>
      <h1>Assistente</h1>
    </header>

    <p class="aviso">
      Tira dúvidas de treino. Não substitui médico, fisioterapeuta ou profissional de educação física.
    </p>

    @if (nomeFoco(); as nome) {
      <p class="foco">Conversando sobre: <strong>{{ nome }}</strong></p>
    }

    @if (!svc.disponivel) {
      <p class="apoio">O assistente precisa da conta conectada ao Firebase, que não está configurada neste app.</p>
    } @else {
      @if (mensagens().length === 0) {
        <ul class="sugestoes" aria-label="Perguntas sugeridas">
          @for (s of sugestoes(); track s) {
            <li><button type="button" class="sugestao" (click)="perguntarTexto(s)">{{ s }}</button></li>
          }
        </ul>
      }

      <ol class="conversa" aria-live="polite" aria-label="Conversa">
        @for (m of mensagens(); track $index) {
          <li class="msg" [class.msg--pessoa]="m.papel === 'pessoa'">{{ m.texto }}</li>
        }
        @if (pensando()) {
          <li class="msg msg--espera">Pensando…</li>
        }
      </ol>

      @if (erro()) {
        <p class="erro" role="alert">{{ erro() }}</p>
      }

      <form class="envio" (submit)="enviar($event, campo)">
        <label class="sr-only" for="pergunta">Sua dúvida</label>
        <input
          #campo
          id="pergunta"
          type="text"
          autocomplete="off"
          maxlength="500"
          placeholder="Ex.: como evito dor no ombro no supino?"
          [disabled]="pensando()"
        />
        <button type="submit" class="btn btn--destaque" [disabled]="pensando()">Enviar</button>
      </form>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; padding-bottom: 24px; }
    .topo { display: flex; align-items: center; gap: 8px; }
    .topo h1 { font-family: var(--font-display); font-size: 24px; margin: 0; }
    .voltar { min-width: 44px; min-height: 44px; border: 0; background: none; color: var(--ink); }
    .aviso, .apoio { margin: 0; font-size: 13px; color: var(--muted); }
    .foco { margin: 0; font-size: 14px; }
    .sugestoes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    .sugestao { width: 100%; min-height: 48px; padding: 10px 14px; border-radius: 16px; border: 1.5px solid var(--accent-soft-borda); background: var(--accent-soft); color: var(--ink); font: inherit; font-weight: 600; text-align: left; }
    .conversa { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    .msg { align-self: flex-start; max-width: 88%; padding: 10px 14px; border-radius: 16px; background: var(--card); border: 1px solid var(--line); white-space: pre-wrap; }
    .msg--pessoa { align-self: flex-end; background: var(--accent-soft); border-color: var(--accent-soft-borda); }
    .msg--espera { color: var(--muted); }
    .erro { margin: 0; color: var(--perigo); font-size: 14px; }
    .envio { display: flex; gap: 8px; position: sticky; bottom: 0; padding-top: 8px; background: var(--bg); }
    .envio input { flex: 1; min-width: 0; min-height: 52px; padding: 0 14px; border-radius: 16px; border: 1.5px solid var(--line); background: var(--card); color: var(--ink); font: inherit; }
  `,
})
export class Assistente {
  /** Exercício que originou a conversa (vem do endereço). */
  readonly exercicio = input<string>();
  /** Treino (ficha) que originou a conversa; vai inteiro como contexto. */
  readonly ficha = input<string>();

  protected readonly svc = inject(AssistenteService);
  private readonly ex = inject(ExerciseService);
  private readonly nav = inject(NavegacaoService);
  private readonly plans = inject(PlanService);

  protected readonly mensagens = signal<Mensagem[]>([]);
  protected readonly pensando = signal(false);
  protected readonly erro = signal('');

  private readonly alvo = computed(() => {
    const id = this.exercicio();
    return id && this.ex.ready() ? this.ex.get(id) : undefined;
  });
  private readonly alvoFicha = computed(() => {
    const id = this.ficha();
    return id && this.ex.ready() ? this.plans.get(id) : undefined;
  });

  /** Perguntas prontas para começar a conversa sem digitar; mudam quando há um exercício em foco. */
  protected readonly sugestoes = computed(() =>
    this.alvo()
      ? ['Como executar corretamente?', 'Quais os erros mais comuns?', 'Como evitar lesão neste exercício?', 'Quantas séries e repetições fazer?']
      : this.alvoFicha()
        ? ['Esse treino está equilibrado?', 'Quanto tempo ele deve durar?', 'Como aquecer antes dele?', 'Como encurtar se eu estiver com pouco tempo?']
        : ['Como organizar a divisão dos treinos na semana?', 'Quanto descansar entre as séries?', 'Quando aumentar a carga?', 'Dor muscular depois do treino é normal?'],
  );
  protected readonly nomeFoco = computed(() => {
    const e = this.alvo();
    return [e ? this.ex.nome(e) : '', this.alvoFicha()?.nome ?? ''].filter(Boolean).join(' · ');
  });

  constructor() {
    // Os passos só são baixados quando alguém abre um exercício; aqui pedimos junto do contexto.
    effect(() => {
      const id = this.exercicio();
      if (id) this.ex.carregarInstrucoes(id);
    });
  }

  protected voltar(): void {
    this.nav.voltar('/');
  }

  protected enviar(evento: Event, campo: HTMLInputElement): void {
    evento.preventDefault();
    const pergunta = campo.value.trim();
    if (!pergunta || this.pensando()) return;
    campo.value = '';
    void this.perguntarTexto(pergunta);
  }

  protected async perguntarTexto(pergunta: string): Promise<void> {
    if (this.pensando()) return;
    this.erro.set('');
    const historico = this.mensagens();
    this.mensagens.set([...historico, { papel: 'pessoa', texto: pergunta }]);
    this.pensando.set(true);
    try {
      let resposta = '';
      for await (const pedaco of this.svc.perguntar(historico, pergunta, ...this.contexto())) {
        resposta += pedaco;
        this.mensagens.set([...historico, { papel: 'pessoa', texto: pergunta }, { papel: 'assistente', texto: resposta }]);
        this.pensando.set(false);
      }
    } catch {
      this.erro.set('Não consegui responder agora. Confira a conexão e tente de novo.');
    } finally {
      this.pensando.set(false);
    }
  }

  private contexto(): string[] {
    const e = this.alvo();
    const f = this.alvoFicha();
    return [
      ...(e ? [contextoExercicio(e, this.ex.nome(e), this.ex.labels(), this.ex.instrucoes(e).passos)] : []),
      ...(f ? [contextoFicha(f, (id) => { const x = this.ex.get(id); return x ? this.ex.nome(x) : id; })] : []),
    ];
  }
}
