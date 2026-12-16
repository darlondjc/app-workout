import { BarraTopo } from '../core/barra-topo';
import { ContaLink } from '../core/conta-link';
import { Esqueleto } from '../core/esqueleto';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ExerciseService, GRUPOS } from '../core/exercise.service';
import { Icon } from '../core/icon';
import { NavegacaoService } from '../core/navegacao.service';
import { PlanService } from '../core/plan.service';
import { Nivel } from '../core/suggestion';
import { ToastService } from '../core/toast.service';
import { TreinoDoDia, gruposFaltantes, listaEm, treinoDoDia } from '../core/treino-do-dia';

@Component({
  selector: 'app-daily-workout',
  imports: [BarraTopo, ContaLink, Esqueleto, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <app-barra-topo [titulo]="modoCompletar() ? 'Completar a ficha' : 'Treino do dia'" [comVoltar]="true" (voltar)="nav.voltar('/fichas')"><app-conta-link [tamanho]="34" /></app-barra-topo>
      <header>
        <button type="button" class="voltar" (click)="nav.voltar('/fichas')"><app-icon name="back" [size]="18" [stroke]="2.2" /> Voltar</button>
        <h1 class="titulo">{{ modoCompletar() ? 'Completar a ficha' : 'Treino do dia' }}</h1>
        @if (!modoCompletar()) {
          <p class="apoio">Escolha o que quer treinar hoje. Eu sugiro um treino com exercícios que não estão nas suas fichas.</p>
        } @else if (!ex.ready()) {
          <p class="apoio">Vendo o que falta na ficha…</p>
        } @else if (faltantes().length === 0) {
          <p class="apoio">A ficha {{ fichaAtual() }} já trabalha todos os grupos musculares principais. Se quiser, escolha grupos abaixo para um treino extra.</p>
        } @else {
          <p class="apoio">
            Faltam na ficha {{ fichaAtual() }}: {{ faltamTexto() }}. Já deixei marcado{{ escolhidos().length > 1 ? 's' : '' }} {{ escolhidosTexto() }} para este treino; você pode trocar.
            @if (faltantes().length > maxGrupos) {
              Os outros ficam para um próximo treino de complemento.
            }
          </p>
        }
      </header>

      @if (!ex.ready()) {
        @if (ex.error()) {
          <p class="apoio">Não foi possível carregar os exercícios.</p>
          <button type="button" class="btn btn--escuro" (click)="ex.carregar()">Tentar de novo</button>
        } @else {
          <app-esqueleto modelo="formulario" texto="Carregando exercícios…" />
        }
      } @else if (!resultado()) {
        <fieldset>
          <legend>Grupo muscular</legend>
          <div class="chips-linha">
            @for (g of grupos; track g.key) {
              <button type="button" class="chip" [attr.aria-pressed]="escolhidos().includes(g.key)" [disabled]="!escolhidos().includes(g.key) && escolhidos().length >= maxGrupos" (click)="alternar(g.key)">{{ g.label }}</button>
            }
          </div>
          <p class="apoio nota">Escolha até {{ maxGrupos }} grupos para o treino não ficar enorme.</p>
        </fieldset>

        <fieldset>
          <legend>Cardio no final</legend>
          <div class="chips-linha">
            <button type="button" class="chip" [attr.aria-pressed]="cardio()" (click)="cardio.set(true)">Com cardio</button>
            <button type="button" class="chip" [attr.aria-pressed]="!cardio()" (click)="cardio.set(false)">Sem cardio</button>
          </div>
        </fieldset>

        @if (escolhidos().length > 1) {
          <fieldset>
            <legend>Máximo de exercícios</legend>
            <div class="chips-linha">
              @for (m of opcoesMaximo(); track m) {
                <button type="button" class="chip" [attr.aria-pressed]="maximoAtual() === m" (click)="maximo.set(m)">{{ m }}</button>
              }
            </div>
            <p class="apoio nota">Com vários grupos, o treino pode ficar grande. Divido esse limite entre eles{{ cardio() ? ' (o cardio conta)' : '' }}.</p>
          </fieldset>
        }

        <fieldset>
          <legend>Nível</legend>
          <div class="chips-linha">
            @for (n of niveis; track n.key) {
              <button type="button" class="chip" [attr.aria-pressed]="nivel() === n.key" (click)="nivel.set(n.key)">{{ n.label }}</button>
            }
          </div>
        </fieldset>

        <button type="button" class="btn btn--escuro" [disabled]="escolhidos().length === 0" (click)="sugerir()">
          <app-icon name="clipboard" [size]="18" [stroke]="2.2" /> Sugerir treino
        </button>
        @if (escolhidos().length === 0) {
          <p class="apoio nota">Escolha pelo menos um grupo muscular.</p>
        }
      } @else {
        @let r = resultado()!;
        <h2 class="sub">Seu treino de hoje</h2>
        @if (r.itens.length === 0) {
          <p class="apoio">
            Não encontrei exercícios novos para essa escolha: todos já estão nas suas fichas. Tente outro grupo ou outro nível.
          </p>
          <button type="button" class="btn btn--claro" (click)="descartar()">Voltar às opções</button>
        } @else {
          <ol class="lista">
            @for (it of r.itens; track it.exerciseId) {
              <li class="card item">
                <a class="item__foto" [routerLink]="['/exercicio', it.exerciseId]" aria-label="Ver instruções do exercício">
                  <img [src]="ex.miniatura(it.exerciseId)" alt="" loading="lazy" />
                </a>
                <span class="item__txt">
                  <a class="item__nome" [routerLink]="['/exercicio', it.exerciseId]">{{ nome(it.exerciseId) }}</a>
                  <span class="apoio">{{ it.unidade === 'min' ? it.reps + ' min' : it.series + ' × ' + it.reps + ' · descanso ' + it.descanso + ' s' }}</span>
                </span>
              </li>
            }
          </ol>
          @if (r.semCardio) {
            <p class="apoio nota">Não sobrou cardio fora das suas fichas, então ficou sem.</p>
          }
          <div class="acoes">
            <button type="button" class="btn btn--escuro" (click)="aceitar()">
              <app-icon name="check" [size]="20" [stroke]="2.5" /> Aceitar e iniciar treino
            </button>
            <button type="button" class="btn btn--claro" (click)="variacao.set(variacao() + 1)">
              <app-icon name="refresh" [size]="18" [stroke]="2.2" /> Sugerir outro
            </button>
            <button type="button" class="btn btn--claro" (click)="descartar()">
              <app-icon name="close" [size]="18" [stroke]="2.2" /> Descartar
            </button>
          </div>
          <p class="apoio nota">
            @if (fichaAtual(); as f) {
              Ao aceitar, o treino é adicionado à sua ficha {{ conjunto() ? '' : 'atual ' }}({{ f }}) e você já pode começar.
            } @else {
              Ao aceitar, o treino vira sua primeira ficha e você já pode começar.
            } Ajuste as cargas na hora; na dúvida, consulte um profissional.
          </p>
        }
      }
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
    .page {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .voltar {
      border: 0;
      background: none;
      padding: 0;
      font: inherit;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-height: 44px;
      color: var(--muted);
      font-size: 14px;
    }
    fieldset {
      border: none;
      padding: 0;
      margin: 0;
      min-width: 0;
    }
    legend {
      font-weight: 700;
      font-size: 15px;
      margin-bottom: 8px;
      padding: 0;
    }
    .chips-linha {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .sub {
      font-size: 18px;
    }
    .lista {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px;
    }
    .item__foto img {
      width: 56px;
      height: 56px;
      border-radius: 10px;
      object-fit: cover;
      background: var(--img-fundo);
      display: block;
    }
    .item__txt {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .item__nome {
      font-weight: 600;
    }
    .acoes {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .nota {
      font-size: 12px;
    }
    button:disabled {
      opacity: 0.45;
    }
  `,
})
export class DailyWorkout {
  protected readonly nav = inject(NavegacaoService);
  protected readonly ex = inject(ExerciseService);
  private readonly plans = inject(PlanService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  /** Vem do endereço quando a pessoa pediu o treino para uma ficha em particular; sem ele, vale a ficha atual. */
  readonly conjunto = input<string>();

  protected readonly grupos = GRUPOS;
  /** Nome da ficha que recebe o treino do dia: a atual (a ativa). */
  protected readonly fichaAtual = computed(() => {
    const c = this.conjunto();
    const alvo = c ? this.plans.fichas().find((f) => f.conjunto?.id === c) : undefined;
    if (alvo) return alvo.conjunto!.nome;
    const a = this.plans.fichas().find((f) => f.id === this.plans.ativaId()) ?? this.plans.fichas()[0];
    return a ? (a.conjunto?.nome ?? a.nome) : '';
  });
  protected readonly niveis: { key: Nivel; label: string }[] = [
    { key: 'beginner', label: 'Iniciante' },
    { key: 'intermediate', label: 'Intermediário' },
    { key: 'expert', label: 'Avançado' },
  ];

  /** Mais que isso deixaria o treino grande demais. */
  protected readonly maxGrupos = 2;
  protected readonly escolhidos = signal<string[]>([]);

  /** Vem do endereço quando o treino é para completar o que falta na ficha (precisa do `conjunto`). */
  readonly completar = input<string>();
  protected readonly modoCompletar = computed(() => !!this.completar() && !!this.conjunto());
  /** Grupos principais que nenhum treino da ficha trabalha (vazio enquanto os exercícios carregam). */
  protected readonly faltantes = computed(() => {
    const c = this.conjunto();
    if (!this.modoCompletar() || !c || !this.ex.ready()) return [];
    const ids = this.plans.fichas().filter((f) => f.conjunto?.id === c).flatMap((f) => f.itens.map((i) => i.exerciseId));
    return gruposFaltantes(this.ex.exercises(), ids);
  });
  private readonly rotulo = (k: string) => GRUPOS.find((g) => g.key === k)?.label ?? k;
  protected readonly faltamTexto = computed(() => listaEm(this.faltantes().map(this.rotulo)));
  protected readonly escolhidosTexto = computed(() => listaEm(this.escolhidos().map(this.rotulo)));
  private completarAplicado = false;

  constructor() {
    // Para completar a ficha, já vêm marcados os maiores grupos que faltam (até o limite de grupos); a pessoa pode trocar.
    effect(() => {
      const faltam = this.faltantes();
      if (this.completarAplicado || faltam.length === 0) return;
      this.completarAplicado = true;
      untracked(() => this.escolhidos.set(faltam.slice(0, this.maxGrupos)));
    });
  }
  protected readonly cardio = signal(false);
  protected readonly nivel = signal<Nivel>('intermediate');
  protected readonly maximo = signal(8);
  protected readonly variacao = signal(0);

  /** Opções de máximo: pelo menos 1 exercício por grupo (e 1 para o cardio, se pedido). */
  protected readonly opcoesMaximo = computed(() => {
    const minimo = this.escolhidos().length + (this.cardio() ? 1 : 0);
    return [4, 6, 8, 10, 12, 15].filter((m) => m >= minimo);
  });

  /** O máximo escolhido, ajustado para a opção válida mais próxima quando as escolhas mudam. */
  protected readonly maximoAtual = computed(() => {
    const ops = this.opcoesMaximo();
    return ops.find((m) => m >= this.maximo()) ?? ops.at(-1) ?? this.maximo();
  });
  /** Só depois de tocar em "Sugerir treino": as escolhas ficam fixas até aceitar ou descartar. */
  private readonly pedido = signal<{ grupos: string[]; cardio: boolean; nivel: Nivel; maximo?: number } | null>(null);

  protected readonly resultado = computed<TreinoDoDia | null>(() => {
    const p = this.pedido();
    if (!p || !this.ex.ready()) return null;
    const excluidos = new Set(this.plans.fichas().flatMap((f) => f.itens.map((i) => i.exerciseId)));
    return treinoDoDia(this.ex.exercises(), { ...p, excluidos, variacao: this.variacao() });
  });

  protected alternar(chave: string): void {
    this.escolhidos.update((l) => {
      if (l.includes(chave)) return l.filter((c) => c !== chave);
      return l.length >= this.maxGrupos ? l : [...l, chave];
    });
  }

  protected sugerir(): void {
    this.variacao.set(0);
    const varios = this.escolhidos().length > 1;
    this.pedido.set({ grupos: this.escolhidos(), cardio: this.cardio(), nivel: this.nivel(), ...(varios ? { maximo: this.maximoAtual() } : {}) });
  }

  protected descartar(): void {
    this.pedido.set(null);
  }

  protected nome(id: string): string {
    const e = this.ex.get(id);
    return e ? this.ex.nome(e) : id;
  }

  protected aceitar(): void {
    const r = this.resultado();
    if (!r || r.itens.length === 0) return;
    const hoje = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    const grupos = (this.pedido()?.grupos ?? []).map(this.rotulo);
    const nome = this.modoCompletar() && grupos.length > 0 ? `Complemento · ${listaEm(grupos)}` : `Treino do dia · ${hoje}`;
    const { treino, ficha } = this.plans.adicionarTreino(nome, r.itens, this.conjunto());
    this.toast.mostrar(`Treino adicionado à ficha ${ficha}`);
    this.router.navigate(['/treino', treino.id], { replaceUrl: true });
  }
}
