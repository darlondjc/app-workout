import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { resumoAtividade } from '../core/atividade';
import { AtividadeDialogo } from '../core/atividade-dialogo';
import { MedalhasService } from '../core/medalhas.service';
import { Dialogo } from '../core/dialogo';
import { ExercicioDialogo } from '../core/exercicio-dialogo';
import { ExerciseService } from '../core/exercise.service';
import { Icon } from '../core/icon';
import { AtividadeRegistro, RegistroPeso, Sessao } from '../core/models';
import { PlanService } from '../core/plan.service';
import { SessaoDetalhe } from '../core/sessao-detalhe';
import { SessaoPropria } from '../core/sessao-propria';
import { SocialService } from '../core/social.service';
import { CHAVE_META, lerMeta, metaPadrao } from '../core/meta';
import { MapaMuscular } from '../core/mapa-muscular';
import { MedidasGrafico } from '../core/medidas-grafico';
import { PesoGrafico } from '../core/peso-grafico';
import { caloriasDaSessao, caloriasNoMes, kcalTexto } from '../core/calorias';
import { PesoService } from '../core/peso.service';
import { PeriodoTreinos, calcularResumo, dataISO, gerarInsights, serieDeTreinos, volumeSessao } from '../core/stats';

const CHAVE_DISPENSADAS = 'app-workout:mensagens-dispensadas:v1';
const LETRAS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

function lerDispensadas(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CHAVE_DISPENSADAS) ?? '[]');
    return Array.isArray(v) ? v.filter((t): t is string => typeof t === 'string') : [];
  } catch {
    return [];
  }
}

@Component({
  selector: 'app-progress',
  imports: [AtividadeDialogo, ExercicioDialogo, Icon, SessaoDetalhe, SessaoPropria, Dialogo, PesoGrafico, MedidasGrafico, MapaMuscular],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="pagina">
      <article class="card meta" aria-labelledby="t-meta">
        <div class="meta__topo">
          <h2 id="t-meta" class="titulo-cartao">Esta semana</h2>
          @if (editavel()) {
            <div class="passo" role="group" aria-label="Meta de treinos por semana">
              <span class="apoio">Meta</span>
              <button type="button" aria-label="Diminuir a meta" [disabled]="resumo().metaSemanal <= 1" (click)="mudarMeta(-1)">−</button>
              <span>{{ resumo().metaSemanal }}×</span>
              <button type="button" aria-label="Aumentar a meta" [disabled]="resumo().metaSemanal >= 7" (click)="mudarMeta(1)">+</button>
            </div>
          } @else {
            <span class="passo"><span>meta {{ resumo().metaSemanal }}× por semana</span></span>
          }
        </div>
        <p class="grande">{{ resumo().treinosSemana }} <small>de {{ resumo().metaSemanal }} treinos{{ faltaMeta() }}</small></p>
        <div class="trilha" role="progressbar" aria-label="Treinos da semana" aria-valuemin="0" [attr.aria-valuemax]="resumo().metaSemanal" [attr.aria-valuenow]="resumo().treinosSemana">
          <div class="trilha__cheia" [style.width.%]="percentualMeta()"></div>
        </div>
        @if (resumo().semanasSeguidas > 0) {
          <span class="pilula">{{ resumo().semanasSeguidas }} {{ resumo().semanasSeguidas === 1 ? 'semana seguida' : 'semanas seguidas' }} na meta</span>
        }
        @for (i of insights(); track i.texto) {
          <p class="insight" [class]="'insight insight--' + i.tipo">
            <span class="insight__txt">{{ i.texto }}</span>
            @if (editavel()) {
              <button type="button" class="insight__x" aria-label="Dispensar esta mensagem" (click)="dispensar(i.texto)">
                <app-icon name="close" [size]="16" [stroke]="2.4" />
              </button>
            }
          </p>
        }
      </article>

      <article class="card calendario" aria-labelledby="t-cal">
        <div class="cal__topo">
          <button type="button" class="seta" aria-label="Mês anterior" (click)="mudarMes(-1)">
            <app-icon name="back" [size]="20" [stroke]="2.4" />
          </button>
          <h2 id="t-cal" class="mes">{{ tituloMes() }}</h2>
          <button type="button" class="seta" aria-label="Próximo mês" [disabled]="ehMesAtual()" (click)="mudarMes(1)">
            <app-icon name="chevron" [size]="20" [stroke]="2.4" />
          </button>
        </div>
        <div class="cal__semana" aria-hidden="true">
          @for (l of letras; track $index) {
            <span>{{ l }}</span>
          }
        </div>
        <div class="cal__grade" role="grid" [attr.aria-label]="tituloMes()">
          @for (c of celulas(); track c.chave) {
            @if (c.dia) {
              <button
                type="button"
                class="cel"
                [class.feito]="c.feito"
                [class.hoje]="c.hoje"
                [class.sel]="c.iso === selecionado()"
                [attr.aria-label]="c.descricao"
                [attr.aria-pressed]="c.iso === selecionado()"
                (click)="selecionar(c.iso)"
              >
                {{ c.dia }}
              </button>
            } @else {
              <span class="cel cel--vazia"></span>
            }
          }
        </div>
        <p class="legenda apoio">
          <span class="ponto"></span> dia com treino · {{ resumo().treinosMes }} {{ resumo().treinosMes === 1 ? 'treino' : 'treinos' }} neste mês
        </p>

        @if (selecionado(); as iso) {
          <div class="dia-detalhe" aria-live="polite">
            <h3 class="rot">{{ tituloDia(iso) }}</h3>
            @if (editavel() && iso <= hojeISO) {
              <button type="button" class="btn btn--tracejado incluir" aria-haspopup="dialog" (click)="incluindo.set('escolha')">
                <app-icon name="plus" [size]="18" [stroke]="2.4" /> Incluir treino
              </button>
            }
            @for (s of sessoesDoDia(); track s.chave) {
              <div class="sessao">
                <strong>{{ s.fichaNome || 'Treino' }}</strong>
                <span class="apoio">{{ s.resumo }}</span>
                @if (s.sessao.registros?.length) {
                  <button type="button" class="ver-treino" aria-haspopup="dialog" (click)="sessaoAberta.set(s.chave)">Ver treino</button>
                }
              </div>
            }
            @if (!sessoesDoDia().length) {
              <p class="apoio sem-treino">Sem treino neste dia.</p>
            }
          </div>
        }
      </article>

      @if (sessaoDoDialogo(); as d) {
        <app-dialogo [titulo]="d.fichaNome || 'Treino'" [subtitulo]="d.dia" (fechar)="sessaoAberta.set(null); exercicioAberto.set(null)">
          @if (editavel()) {
            <app-sessao-propria [sessao]="d.sessao" [kcal]="d.kcal" (verExercicio)="exercicioAberto.set($event)" (excluida)="sessaoAberta.set(null)" />
          } @else {
            <app-sessao-detalhe [sessao]="d.sessao" [kcal]="d.kcal" (verExercicio)="exercicioAberto.set($event)" />
          }
        </app-dialogo>
      }

      @if (incluindo() === 'escolha' && selecionado(); as iso) {
        <app-dialogo titulo="Incluir treino" [subtitulo]="tituloDia(iso)" (fechar)="incluindo.set(null)">
          <div class="escolhas">
            <button type="button" class="opcao" (click)="incluindo.set('atividade')">
              <span class="opcao__icone"><app-icon name="trend" [size]="22" [stroke]="2.2" /></span>
              <span class="opcao__texto"><strong>Atividade avulsa</strong><span class="apoio">Corrida, futebol, natação…</span></span>
              <app-icon name="chevron" [size]="18" [stroke]="2.4" />
            </button>
            @if (plans.fichas().length) {
              <h3 class="rot escolhas__titulo">Treino de uma ficha</h3>
              @for (f of plans.fichas(); track f.id) {
                <button type="button" class="opcao" (click)="incluirFicha(f.id, iso)">
                  <span class="opcao__icone"><app-icon name="clipboard" [size]="22" [stroke]="2.2" /></span>
                  <span class="opcao__texto"><strong>{{ f.nome }}</strong><span class="apoio">{{ f.itens.length }} {{ f.itens.length === 1 ? 'exercício' : 'exercícios' }}</span></span>
                  <app-icon name="chevron" [size]="18" [stroke]="2.4" />
                </button>
              }
            }
          </div>
        </app-dialogo>
      }
      @if (incluindo() === 'atividade' && selecionado(); as iso) {
        <app-atividade-dialogo [subtitulo]="tituloDia(iso)" (adicionar)="incluirAtividade($event, iso)" (cancelar)="incluindo.set(null)" />
      }

      @if (exercicioAberto(); as id) {
        <app-exercicio-dialogo [id]="id" (fechar)="exercicioAberto.set(null)" />
      }

      <h2 class="secao">Este mês</h2>
      <div class="numeros">
        <div class="card num">
          <strong>{{ resumo().treinosMes }}</strong>
          <span class="apoio">{{ resumo().treinosMes === 1 ? 'treino' : 'treinos' }} no mês</span>
          @if (comparacaoMes(); as c) {
            <span class="delta" [class.delta--baixo]="c.menos">{{ c.texto }}</span>
          }
        </div>
        <div class="card num"><strong>{{ volume(resumo().volumeMes) }}</strong><span class="apoio">carga total no mês</span></div>
        @if (kcalMes() !== null) {
          <div class="card num"><strong>{{ kcalMes() }}</strong><span class="apoio">calorias estimadas no mês</span></div>
        }
        <div class="card num"><strong>{{ duracao(resumo().descansoMedio) }}</strong><span class="apoio">descanso médio entre séries</span></div>
      </div>
      @if (kcalMes() !== null) {
        <p class="apoio nota-num">Calorias estimadas a partir do seu peso e da duração dos treinos.</p>
      }

      <article class="card sem" aria-labelledby="t-sem">
        <div class="sem__topo">
          <h2 id="t-sem" class="rot">{{ resumoBarras().titulo }}</h2>
          <div class="periodos" role="radiogroup" aria-label="Período do gráfico de treinos">
            @for (p of periodosTreinos; track p.valor) {
              <button type="button" role="radio" [attr.aria-checked]="periodoTreinos() === p.valor" (click)="escolherPeriodo(p.valor)">{{ p.rotulo }}</button>
            }
          </div>
        </div>
        <p class="grande">{{ resumoBarras().total }} <small>{{ resumoBarras().total === 1 ? 'treino' : 'treinos' }} {{ resumoBarras().emQuanto }}</small></p>
        <div class="navegar">
          <button type="button" class="seta" aria-label="Período anterior" (click)="moverTreinos(1)">‹</button>
          <span class="janela" aria-live="polite">{{ resumoBarras().inicio }} – {{ resumoBarras().fim }}</span>
          <button type="button" class="seta" aria-label="Período seguinte" [disabled]="deslocTreinos() === 0" (click)="moverTreinos(-1)">›</button>
        </div>
        @if (resumoBarras().comparacao; as c) {
          <span class="pilula" [class.pilula--baixo]="c.menos">{{ c.texto }}</span>
        }
        <div class="plot">
          <ol class="barras" [class.barras--muitas]="barras().length > 8">
            @for (b of barras(); track b.inicio) {
              <li [attr.aria-label]="b.descricao">
                <span class="barra" [class.meta-ok]="b.ok" [class.andamento]="b.atual && !b.ok" [class.atual]="b.atual" [style.height.%]="b.altura"></span>
                @if (b.treinos > 0) {
                  <span class="num-barra" [style.bottom.%]="b.altura">{{ b.treinos }}</span>
                }
              </li>
            }
          </ol>
          <span class="linha-meta" [style.bottom.%]="resumoBarras().alturaMeta"></span>
          <span class="rotulo-meta" [style.bottom.%]="resumoBarras().alturaMeta">Meta {{ resumoBarras().metaLinha }}</span>
        </div>
        <ol class="datas" [class.barras--muitas]="barras().length > 8" [style.grid-template-columns]="'repeat(' + barras().length + ', minmax(0, 1fr))'" aria-hidden="true">
          @for (b of barras(); track b.inicio) {
            <li>{{ b.atual ? 'agora' : b.rotulo }}</li>
          }
        </ol>
        <dl class="resumo-sem">
          <div><dt>Média</dt><dd>{{ resumoBarras().media }}</dd></div>
          <div><dt>Melhor</dt><dd>{{ resumoBarras().melhor }}</dd></div>
          <div><dt>Na meta</dt><dd>{{ resumoBarras().naMeta }} de {{ resumoBarras().fechadas }}</dd></div>
        </dl>
      </article>

      @if (recordes().length) {
        <article class="card" aria-labelledby="t-rec">
          <h2 id="t-rec" class="rot">Recordes do último treino</h2>
          <ul class="recordes">
            @for (r of recordes(); track r.exerciseId) {
              <li><span>{{ r.nome }}</span><strong>{{ r.carga }} kg</strong></li>
            }
          </ul>
        </article>
      }

      <app-mapa-muscular [historico]="historico()" />

      @if (editavel()) {
        @if (!semSaude()) {
          <app-peso-grafico />
          <app-medidas-grafico />
        }
      } @else if (pesos(); as p) {
        <app-peso-grafico [registros]="p" [somenteLeitura]="true" />
      }

      <div class="projetado"><ng-content /></div>
    </section>
  `,
  styles: `
    .pagina { display: flex; flex-direction: column; gap: 10px; }
    .projetado:empty { display: none; }
    .card { padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; }
    .rot { font-size: 14px; font-weight: 500; color: var(--muted); margin: 0; }
    .meta__topo { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .passo { display: inline-flex; align-items: center; gap: 4px; font-weight: 700; }
    .passo button { width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--line); background: var(--card); font: inherit; font-size: 18px; }
    .passo span { min-width: 28px; text-align: center; }
    .titulo-cartao { font-family: var(--font-display); font-size: 18px; margin: 0; }
    .secao { font-family: var(--font-display); font-size: 18px; margin: 8px 2px 0; }
    .nota-num { margin: 0 2px; font-size: 12px; }
    .delta { font-size: 12px; font-weight: 700; color: var(--accent-ink); }
    .delta--baixo { color: var(--muted); }
    .numeros .num:last-child:nth-child(odd) { grid-column: 1 / -1; }
    .grande { font-family: var(--font-display); font-size: 32px; font-weight: 700; line-height: 1; margin: 0; }
    .grande small { font-family: var(--font); font-size: 14px; font-weight: 500; color: var(--muted); }
    .trilha { height: 8px; border-radius: 4px; background: var(--soft); overflow: hidden; }
    .trilha__cheia { height: 100%; background: var(--progresso); border-radius: 4px; transition: width 0.25s; }
    .insight { display: flex; align-items: flex-start; gap: 8px; margin: 0; padding: 8px 12px; border-radius: 12px; background: var(--soft); font-size: 14px; line-height: 1.35; }
    .insight__txt { flex: 1; min-width: 0; }
    .insight__x { flex: none; width: 44px; height: 44px; margin: -4px -8px -4px 0; border: 0; border-radius: 50%; background: none; color: var(--muted); display: flex; align-items: center; justify-content: center; }
    .insight--conquista { background: var(--accent-soft); }
    .cal__topo { display: flex; align-items: center; justify-content: space-between; }
    .mes { font-family: var(--font-display); font-size: 18px; margin: 0; }
    .seta { width: 44px; height: 44px; border-radius: 50%; border: 0; background: var(--soft); display: flex; align-items: center; justify-content: center; color: var(--ink); }
    .seta:disabled { opacity: 0.35; }
    .cal__semana, .cal__grade { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px 4px; text-align: center; }
    .cal__semana { font-size: 12px; color: var(--muted); }
    .cel { width: 44px; height: 44px; justify-self: center; border-radius: 50%; border: 1.5px solid transparent; background: transparent; font: inherit; font-size: 14px; color: var(--ink); padding: 0; }
    .cel--vazia { pointer-events: none; }
    .cel.hoje { border-color: var(--ink); }
    .cel.feito { background: var(--ink-bg); color: var(--accent); font-weight: 700; }
    .cel.sel { box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--accent-ink); }
    .legenda { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 12px; }
    .ponto { width: 10px; height: 10px; border-radius: 50%; background: var(--progresso); flex: none; }
    .dia-detalhe { border-top: 1px solid var(--soft); padding-top: 8px; display: flex; flex-direction: column; gap: 6px; }
    .sessao { display: flex; flex-direction: column; gap: 2px; }
    .ver-treino { align-self: flex-start; min-height: 44px; padding: 0; border: 0; background: none; font: inherit; font-weight: 700; color: var(--accent-ink); }
    .numeros { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    .num { gap: 2px; }
    .num strong { font-family: var(--font-display); font-size: 24px; line-height: 1.1; }
    .num span { font-size: 12px; line-height: 1.3; }
    .sem { gap: 8px; }
    .sem__topo { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
    .sem__topo .rot { margin: 0; }
    .periodos { display: inline-flex; padding: 3px; gap: 2px; border-radius: 999px; background: var(--soft); }
    .periodos button { min-height: 44px; padding: 0 12px; border: 0; border-radius: 999px; background: transparent; font-size: 13px; font-weight: 700; color: var(--muted); }
    .periodos button[aria-checked='true'] { background: var(--ink-bg); color: var(--accent); }
    .navegar { display: flex; align-items: center; justify-content: center; gap: 8px; }
    .seta { min-width: 44px; min-height: 44px; border: 0; border-radius: 999px; background: var(--soft); color: var(--ink); font-size: 22px; font-weight: 700; line-height: 1; }
    .seta:disabled { opacity: 0.35; }
    .janela { font-size: 13px; font-weight: 700; color: var(--muted); min-width: 110px; text-align: center; }
    .pilula { align-self: flex-start; padding: 4px 12px; border-radius: 999px; background: var(--accent-soft); font-size: 13px; font-weight: 700; color: var(--accent-ink); }
    .pilula--baixo { background: var(--soft); color: var(--muted); }
    .plot { position: relative; height: 110px; margin-top: 20px; border-bottom: 1px solid var(--soft); }
    .barras { list-style: none; margin: 0; padding: 0; height: 100%; display: flex; gap: 8px; }
    .barras li { flex: 1; min-width: 0; }
    .barras--muitas { gap: 4px !important; }
    .barras li { position: relative; height: 100%; }
    .barra { position: absolute; left: 0; right: 0; bottom: 0; min-height: 4px; border-radius: 9px 9px 3px 3px; background: color-mix(in srgb, var(--accent-ink) 20%, transparent); }
    .barra.meta-ok { background: linear-gradient(var(--accent-ink), color-mix(in srgb, var(--accent-ink) 70%, #000)); }
    .barra.andamento { background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--accent-ink) 38%, transparent) 0 6px, color-mix(in srgb, var(--accent-ink) 14%, transparent) 6px 12px); }
    .barra.atual { outline: 2px dashed var(--accent-ink); outline-offset: 1px; }
    .num-barra { position: absolute; left: 0; right: 0; margin-bottom: 4px; text-align: center; font-size: 13px; font-weight: 700; line-height: 1; color: var(--ink); }
    .linha-meta { position: absolute; left: 0; right: 0; height: 0; border-top: 2px dashed #e0a21a; pointer-events: none; }
    .rotulo-meta { position: absolute; right: 0; margin-bottom: 4px; padding: 0 3px; border-radius: 4px; background: var(--card); font-size: 11px; font-weight: 700; line-height: 1.3; color: color-mix(in srgb, #e0a21a 60%, var(--ink)); pointer-events: none; }
    .datas { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; text-align: center; font-size: 11px; color: var(--muted); }
    .resumo-sem { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0; }
    .resumo-sem dt { font-size: 12px; color: var(--muted); }
    .resumo-sem dd { margin: 2px 0 0; font-size: 15px; font-weight: 700; color: var(--ink); }
    .recordes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
    .recordes li { display: flex; justify-content: space-between; gap: 12px; }
    .dia-detalhe { position: relative; }
    .sem-treino { margin: 0; }
    .incluir { position: absolute; top: 8px; right: 0; min-height: 40px; padding: 0 14px; border-radius: 12px; font-size: 14px; gap: 6px; }
    .escolhas { display: flex; flex-direction: column; gap: 8px; }
    .escolhas__titulo { margin: 10px 0 0; }
    .opcao { display: flex; align-items: center; gap: 12px; min-height: 64px; padding: 8px 14px; border-radius: 16px; border: 1.5px solid var(--line); background: var(--card); color: var(--ink); font: inherit; text-align: left; }
    .opcao__icone { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; background: var(--ink-bg); color: var(--accent); }
    .opcao__texto { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .opcao__texto strong { overflow-wrap: anywhere; }
    button:disabled { cursor: default; }
  `,
})
export class Progress {
  protected readonly plans = inject(PlanService);
  private readonly medalhas = inject(MedalhasService);
  private readonly social = inject(SocialService);
  private readonly ex = inject(ExerciseService);
  private readonly peso = inject(PesoService);

  /** Treinos da pessoa exibida: os seus ou os de um amigo. */
  readonly historico = input.required<Sessao[]>();
  /** Só a própria pessoa muda a meta. */
  readonly editavel = input(true);
  /** Sem os gráficos de peso e medidas da própria pessoa (ficam na aba Saúde do Perfil). */
  readonly semSaude = input(false);
  /** Peso que um amigo compartilha; sem ele (ou sem ser amigo), o gráfico de peso não aparece nas estatísticas dos outros. */
  readonly pesos = input<RegistroPeso[] | null>(null);
  /** Preenchido ao ver um amigo: as mensagens falam dele. */
  readonly nome = input<string | undefined>(undefined);
  /** Meta publicada pelo amigo. */
  readonly metaBase = input<number | undefined>(undefined);

  constructor() {
    // Esquece as dispensadas que deixaram de existir: se a mesma mensagem voltar mais tarde, é novidade de novo.
    effect(() => {
      if (!this.editavel()) return;
      const atuais = new Set(this.mensagens().map((m) => m.texto));
      untracked(() => {
        const mantidas = this.dispensadas().filter((t) => atuais.has(t));
        if (mantidas.length !== this.dispensadas().length) this.dispensadas.set(mantidas);
      });
    });
    effect(() => {
      const lista = this.dispensadas();
      try {
        localStorage.setItem(CHAVE_DISPENSADAS, JSON.stringify(lista));
      } catch {
        // sem armazenamento: a dispensa vale só até fechar o app
      }
    });
  }

  protected readonly letras = LETRAS;
  private readonly hoje = new Date();
  private readonly metaEscolhida = signal<number | null>(lerMeta());
  /** Primeiro dia do mês exibido no calendário. */
  protected readonly mes = signal(new Date(this.hoje.getFullYear(), this.hoje.getMonth(), 1));
  protected readonly selecionado = signal<string | null>(dataISO(this.hoje));
  protected readonly hojeISO = dataISO(this.hoje);
  /** Etapa de "Incluir treino neste dia": escolher o que incluir, ou preencher uma atividade avulsa. */
  protected readonly incluindo = signal<'escolha' | 'atividade' | null>(null);
  /** Treino do dia aberto no diálogo, para ver os exercícios e séries. */
  protected readonly sessaoAberta = signal<string | null>(null);
  /** Exercício cuja imagem está aberta por cima do detalhe do treino. */
  protected readonly exercicioAberto = signal<string | null>(null);

  /** Sem meta escolhida, usa o número de fichas (entre 2 e 6). */
  private readonly meta = computed(() =>
    this.editavel() ? (this.metaEscolhida() ?? metaPadrao(this.plans.fichas().length)) : (this.metaBase() ?? 3),
  );
  protected readonly resumo = computed(() => calcularResumo(this.historico(), this.hoje, this.meta()));
  /** Calorias estimadas do mês, só nas estatísticas da própria pessoa (o peso dos amigos não entra na conta). */
  protected readonly kcalMes = computed(() => {
    if (!this.editavel()) return null;
    const total = caloriasNoMes(this.historico(), this.peso.registros(), this.hoje.getFullYear(), this.hoje.getMonth());
    return total === null ? null : kcalTexto(total);
  });
  private readonly mensagens = computed(() => gerarInsights(this.resumo(), this.hoje, this.nome()));
  /** Mensagens que a própria pessoa dispensou; uma mensagem nova (texto diferente) aparece de novo. */
  private readonly dispensadas = signal<string[]>(lerDispensadas());
  protected readonly insights = computed(() => {
    const fora = this.dispensadas();
    const lista = this.editavel() ? this.mensagens().filter((m) => !fora.includes(m.texto)) : this.mensagens();
    return lista.slice(0, 1);
  });

  protected dispensar(texto: string): void {
    this.dispensadas.update((l) => (l.includes(texto) ? l : [...l, texto]));
  }
  protected readonly faltaMeta = computed(() => {
    const f = this.resumo().metaSemanal - this.resumo().treinosSemana;
    return f > 0 ? ` · falta${f === 1 ? '' : 'm'} ${f}` : ' · meta batida';
  });
  /** Treinos do mês contra o mês passado; some enquanto não há nada para comparar. */
  protected readonly comparacaoMes = computed(() => {
    const { treinosMes: a, treinosMesAnterior: b } = this.resumo();
    if (a === 0 && b === 0) return null;
    if (a === b) return { texto: 'igual ao mês passado', menos: false };
    const n = Math.abs(a - b);
    return { texto: `${a > b ? '↑' : '↓'} ${n} ${a > b ? 'a mais' : 'a menos'} que no mês passado`, menos: a < b };
  });
  protected readonly percentualMeta = computed(() =>
    Math.min(100, Math.round((this.resumo().treinosSemana / this.resumo().metaSemanal) * 100)),
  );
  private readonly diasFeitos = computed(() => new Set(this.historico().map((s) => s.data)));

  protected readonly tituloMes = computed(() => {
    const m = this.mes().toLocaleDateString('pt-BR', { month: 'long' });
    return `${m.charAt(0).toUpperCase()}${m.slice(1)} de ${this.mes().getFullYear()}`;
  });
  protected readonly ehMesAtual = computed(
    () => this.mes().getFullYear() === this.hoje.getFullYear() && this.mes().getMonth() === this.hoje.getMonth(),
  );

  protected readonly celulas = computed(() => {
    const m = this.mes();
    const total = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    const vazias = (m.getDay() + 6) % 7; // semana começa na segunda
    const feitos = this.diasFeitos();
    const hojeISO = dataISO(this.hoje);
    const lista: { chave: string; dia: number; iso: string; feito: boolean; hoje: boolean; descricao: string }[] = [];
    for (let i = 0; i < vazias; i++) lista.push({ chave: 'v' + i, dia: 0, iso: '', feito: false, hoje: false, descricao: '' });
    for (let d = 1; d <= total; d++) {
      const iso = dataISO(new Date(m.getFullYear(), m.getMonth(), d));
      const feito = feitos.has(iso);
      lista.push({
        chave: iso,
        dia: d,
        iso,
        feito,
        hoje: iso === hojeISO,
        descricao: `${d} de ${m.toLocaleDateString('pt-BR', { month: 'long' })}${iso === hojeISO ? ', hoje' : ''}: ${feito ? 'treino feito' : 'sem treino'}`,
      });
    }
    return lista;
  });

  protected readonly sessoesDoDia = computed(() => {
    const iso = this.selecionado();
    return this.historico()
      .filter((s) => s.data === iso)
      .map((s, i) => {
        const exercicios = s.registros?.length ?? 0;
        const vol = volumeSessao(s);
        const cal = this.editavel() ? caloriasDaSessao(s, this.peso.registros()) : null;
        const calorias = cal === null ? '' : kcalTexto(cal);
        const partes = (s.atividade ? [resumoAtividade(s.atividade)] : [exercicios ? `${exercicios} ${exercicios === 1 ? 'exercício' : 'exercícios'}` : '', vol ? `${this.volume(vol)} de carga` : '']).concat(calorias).filter(Boolean);
        return { chave: `${iso}:${s.id ?? i}`, sessao: s, kcal: cal, fichaNome: s.fichaNome ?? this.plans.get(s.fichaId)?.nome, resumo: partes.join(' · ') || 'Treino concluído' };
      });
  });

  protected readonly periodosTreinos: { valor: PeriodoTreinos; rotulo: string }[] = [
    { valor: 'semanas', rotulo: 'Semanas' },
    { valor: 'seis-meses', rotulo: '6 meses' },
    { valor: 'ano', rotulo: 'Ano' },
  ];
  protected readonly periodoTreinos = signal<PeriodoTreinos>('semanas');
  /** Quantas janelas para trás: 0 é a que termina hoje. */
  protected readonly deslocTreinos = signal(0);
  private readonly serieTreinos = computed(() =>
    serieDeTreinos(this.historico(), this.periodoTreinos(), this.deslocTreinos(), this.hoje, this.meta()),
  );

  protected escolherPeriodo(p: PeriodoTreinos): void {
    this.periodoTreinos.set(p);
    this.deslocTreinos.set(0);
  }

  protected moverTreinos(passo: number): void {
    this.deslocTreinos.update((n) => Math.max(0, n + passo));
  }

  protected readonly barras = computed(() => {
    const barras = this.serieTreinos().barras;
    const mensal = this.periodoTreinos() !== 'semanas';
    const max = Math.max(...barras.map((b) => Math.max(b.meta, b.treinos)), 1);
    return barras.map((b) => {
      const [a, m, d] = mensal ? [b.chave.slice(0, 4), Number(b.chave.slice(5)), 0] : b.chave.split('-').map(Number);
      const quando = mensal ? `${b.rotulo} de ${a}` : `Semana de ${d}/${m}/${a}`;
      return {
        inicio: b.chave,
        treinos: b.treinos,
        ok: b.treinos >= b.meta,
        atual: b.atual,
        altura: Math.round((b.treinos / max) * 100),
        rotulo: b.rotulo,
        descricao: `${quando}: ${b.treinos} ${b.treinos === 1 ? 'treino' : 'treinos'}`,
      };
    });
  });

  /** Totais do gráfico de barras. A barra em andamento fica fora das contagens "na meta" e da comparação. */
  protected readonly resumoBarras = computed(() => {
    const serie = this.serieTreinos();
    const mensal = this.periodoTreinos() !== 'semanas';
    const barras = serie.barras;
    const max = Math.max(...barras.map((b) => Math.max(b.meta, b.treinos)), 1);
    const metaLinha = Math.round(barras.reduce((t, b) => t + b.meta, 0) / barras.length);
    const treinos = barras.map((b) => b.treinos);
    const total = treinos.reduce((t, n) => t + n, 0);
    const fechadas = barras.filter((b) => !b.atual);
    const dif = (fechadas.at(-1)?.treinos ?? 0) - (fechadas.at(-2)?.treinos ?? 0);
    const anterior = mensal ? 'mês anterior' : 'semana anterior';
    const que = mensal ? 'que no' : 'que na';
    const comparacao =
      fechadas.length < 2 || (fechadas.at(-1)?.treinos === 0 && fechadas.at(-2)?.treinos === 0)
        ? null
        : dif === 0
          ? { texto: mensal ? 'Igual ao mês anterior' : 'Igual à semana anterior', menos: false }
          : { texto: `${dif > 0 ? '↑' : '↓'} ${Math.abs(dif)} ${Math.abs(dif) === 1 ? 'treino' : 'treinos'} ${dif > 0 ? 'a mais' : 'a menos'} ${que} ${anterior}`, menos: dif < 0 };
    return {
      titulo: mensal ? 'Treinos por mês' : 'Treinos por semana',
      emQuanto: `em ${barras.length} ${mensal ? 'meses' : 'semanas'}`,
      inicio: serie.inicio,
      fim: serie.fim,
      total,
      media: (total / treinos.length).toLocaleString('pt-BR', { maximumFractionDigits: 1 }),
      melhor: Math.max(...treinos),
      naMeta: fechadas.filter((b) => b.treinos >= b.meta).length,
      fechadas: fechadas.length,
      metaLinha,
      alturaMeta: (metaLinha / max) * 100,
      comparacao,
    };
  });

  protected readonly recordes = computed(() =>
    this.resumo().recordes.map((r) => {
      const e = this.ex.get(r.exerciseId);
      return { ...r, nome: e ? this.ex.nome(e) : r.exerciseId };
    }),
  );

  /** O treino aberto no diálogo, com o dia por extenso. */
  protected readonly sessaoDoDialogo = computed(() => {
    const aberta = this.sessaoAberta();
    const iso = this.selecionado();
    const s = aberta && iso ? this.sessoesDoDia().find((x) => x.chave === aberta) : undefined;
    return s && iso ? { sessao: s.sessao, kcal: s.kcal, fichaNome: s.fichaNome, dia: this.tituloDia(iso) } : null;
  });

  protected incluirFicha(fichaId: string, iso: string): void {
    this.concluirInclusao(this.plans.registrarSessaoPassada(fichaId, iso), null);
  }

  protected incluirAtividade(d: { atividade: AtividadeRegistro; foto: string | null }, iso: string): void {
    this.concluirInclusao(this.plans.registrarAtividade(d.atividade, d.foto !== null, iso), d.foto);
  }

  private concluirInclusao(id: string, foto: string | null): void {
    if (!id) return;
    this.medalhas.aposTreino(id);
    if (foto) void this.social.salvarFoto(id, foto);
    this.incluindo.set(null);
  }

  protected mudarMeta(delta: number): void {
    const nova = Math.max(1, Math.min(7, this.resumo().metaSemanal + delta));
    this.metaEscolhida.set(nova);
    void this.social.publicarMeta(nova);
    try {
      localStorage.setItem(CHAVE_META, String(nova));
    } catch {
      // sem armazenamento: vale só nesta sessão
    }
  }

  protected mudarMes(delta: number): void {
    const m = this.mes();
    this.mes.set(new Date(m.getFullYear(), m.getMonth() + delta, 1));
    this.selecionado.set(null);
  }

  protected selecionar(iso: string): void {
    this.selecionado.set(this.selecionado() === iso ? null : iso);
  }

  protected tituloDia(iso: string): string {
    const [a, m, d] = iso.split('-').map(Number);
    const t = new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  /** 45 → "45 s"; 72 → "1 min 12 s"; sem registro → "—". */
  protected duracao(segundos: number | null): string {
    if (segundos === null) return '—';
    const m = Math.floor(segundos / 60);
    const s = segundos % 60;
    return m === 0 ? `${s} s` : s === 0 ? `${m} min` : `${m} min ${s} s`;
  }

  protected volume(kg: number): string {
    return kg >= 1000 ? `${(kg / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} t` : `${Math.round(kg)} kg`;
  }
}
