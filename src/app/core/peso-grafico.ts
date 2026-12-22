import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Dialogo } from './dialogo';
import { PesoRegistro } from './peso-registro';
import { dataCurta, formatarKg } from './data-texto';
import { RegistroPeso } from './models';
import { MedidasService } from './medidas.service';
import { PesoService } from './peso.service';
import { PeriodoPeso, serieDePeso } from './peso';
import { areaSuave, caminhoSuave } from './grafico-linha';

const LARGURA = 320;
const ALTURA = 150;
const MARGEM = { esq: 42, dir: 14, topo: 14, base: 26 };

/** Espaço mínimo (em unidades do gráfico) entre dois rótulos de data, para não se sobreporem. */
const ESPACO_ROTULO = 40;

const PERIODOS: { valor: PeriodoPeso; rotulo: string; sufixo: string }[] = [
  { valor: 'semana', rotulo: 'Semana', sufixo: 'na semana' },
  { valor: 'mes', rotulo: 'Mês', sufixo: 'no mês' },
  { valor: 'ano', rotulo: 'Ano', sufixo: 'no ano' },
];

/** Quais pontos levam data e valor: da esquerda para a direita, só os que cabem sem se sobrepor; o último sempre aparece. */
function escolherRotulos(xs: number[]): Set<number> {
  const mostrados: number[] = [];
  xs.forEach((cx, i) => {
    const ultimo = mostrados.at(-1);
    if (ultimo === undefined || cx - xs[ultimo] >= ESPACO_ROTULO) mostrados.push(i);
  });
  const fim = xs.length - 1;
  if (fim >= 0 && mostrados.at(-1) !== fim) {
    if (mostrados.length > 1 && xs[fim] - xs[mostrados.at(-1)!] < ESPACO_ROTULO) mostrados.pop();
    mostrados.push(fim);
  }
  return new Set(mostrados);
}

/** Evolução do peso corporal: linha com botões para ver a semana, o mês ou o ano. */
@Component({
  selector: 'app-peso-grafico',
  imports: [Dialogo, PesoRegistro],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card" aria-labelledby="t-peso-graf">
      <div class="topo">
        <h2 id="t-peso-graf" class="rot">{{ temMusculo() ? 'Evolução' : 'Evolução do peso' }}</h2>
        <div class="periodos" role="radiogroup" aria-label="Período do gráfico">
          @for (p of periodos; track p.valor) {
            <button type="button" role="radio" [attr.aria-checked]="periodo() === p.valor" (click)="escolher(p.valor)">{{ p.rotulo }}</button>
          }
        </div>
      </div>

      @if (temMusculo()) {
        <div class="escolha" role="radiogroup" aria-label="Medida do gráfico">
          <button type="button" role="radio" [attr.aria-checked]="!mostrandoMusculo()" (click)="trocarSerie('peso')">Peso</button>
          <button type="button" role="radio" [attr.aria-checked]="mostrandoMusculo()" (click)="trocarSerie('musculo')">Massa muscular</button>
        </div>
      }

      @if (atual(); as a) {
        <p class="grande">{{ kg(a.kg) }} <small>kg{{ mostrandoMusculo() ? ' de massa muscular' : '' }} · {{ data(a.data) }}</small></p>
        <div class="navegar">
          <button type="button" class="seta" aria-label="Período anterior" (click)="mover(1)">‹</button>
          <span class="janela" aria-live="polite">{{ grafico().inicio }} – {{ grafico().fim }}</span>
          <button type="button" class="seta" aria-label="Período seguinte" [disabled]="deslocamento() === 0" (click)="mover(-1)">›</button>
        </div>
        @if (grafico().pontos.length > 0) {
          <p class="variacao" [class.variacao--vazia]="grafico().variacao === null">
            @if (grafico().variacao !== null && grafico().variacao !== 0) {
              <span class="seta-var" aria-hidden="true">{{ grafico().variacao! < 0 ? '↓' : '↑' }}</span>
            }
            {{ textoVariacao() }}
          </p>
          <svg class="grafico" [attr.viewBox]="'0 0 ' + largura + ' ' + altura" role="img" [attr.aria-label]="descricao()">
            <defs>
              <linearGradient id="grad-peso" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" class="grad-topo" />
                <stop offset="1" class="grad-base" />
              </linearGradient>
            </defs>
            @for (l of grafico().linhas; track l.kg) {
              <line class="grade" [attr.x1]="margem.esq" [attr.x2]="largura - margem.dir" [attr.y1]="l.y" [attr.y2]="l.y" />
              <text class="eixo" [attr.x]="margem.esq - 6" [attr.y]="l.y + 4" text-anchor="end">{{ kg(l.kg) }}</text>
            }
            @if (grafico().pontos.length > 1) {
              <path class="area-peso" [attr.d]="grafico().area" fill="url(#grad-peso)" />
              <path class="linha-peso" [attr.d]="grafico().caminho" />
            }
            @for (p of grafico().pontos; track $index) {
              <line class="guia" [attr.x1]="p.cx" [attr.x2]="p.cx" [attr.y1]="p.cy" [attr.y2]="altura - MARGEM_BASE_Y" />
              @if ($last) {
                <circle class="halo-peso" [attr.cx]="p.cx" [attr.cy]="p.cy" r="9" />
              }
              <circle class="ponto-peso" [class.ponto-peso--ultimo]="$last" [attr.cx]="p.cx" [attr.cy]="p.cy" [attr.r]="$last ? 5.5 : 3.5" />
              @if (p.mostrar) {
                <text class="valor" [attr.x]="p.cx" [attr.y]="p.cy - 9" [attr.text-anchor]="p.ancora">{{ kg(p.kg) }}</text>
              }
              @if (p.mostrarData) {
                <text class="eixo data-ponto" [attr.x]="p.cx" [attr.y]="altura - 6" [attr.text-anchor]="p.ancora">{{ p.rotulo }}</text>
              }
            }
          </svg>
          <dl class="resumo">
            <div><dt>Início</dt><dd>{{ kg(grafico().primeiro) }} kg</dd></div>
            <div><dt>Média</dt><dd>{{ kg(grafico().media) }} kg</dd></div>
            <div>
              <dt>{{ mostrandoMusculo() ? 'Maior' : 'Menor' }}</dt>
              <dd>{{ kg(mostrandoMusculo() ? grafico().maximo : grafico().minimo) }} kg</dd>
            </div>
          </dl>
          @if (periodo() === 'ano') {
            <p class="apoio nota">Cada ponto é a média do mês.</p>
          }
        } @else {
          <p class="apoio">Nenhum registro {{ nomePeriodo() }}.{{ somenteLeitura() || deslocamento() > 0 ? '' : '' }}</p>
        }
      } @else if (somenteLeitura()) {
        <p class="apoio">Ainda não há registros de peso.</p>
      } @else {
        <p class="apoio">Registre o seu peso para acompanhar a evolução aqui.</p>
      }

      @if (registros() === null && !somenteLeitura()) {
        <button type="button" class="btn btn--escuro" aria-haspopup="dialog" (click)="registrando.set(true)">Registrar peso</button>
      }
    </article>

    @if (registrando()) {
      <app-dialogo titulo="Registrar peso" [folha]="true" [justa]="true" (fechar)="registrando.set(false)">
        <app-peso-registro (salvo)="registrando.set(false)" />
      </app-dialogo>
    }
  `,
  styles: `
    .card { padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; }
    .topo { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .rot { font-size: 14px; font-weight: 500; color: var(--muted); margin: 0; }
    .escolha { display: flex; flex-wrap: wrap; gap: 6px; }
    .escolha button { min-height: 44px; padding: 0 14px; border: 1px solid var(--line); border-radius: 999px; background: transparent; font-size: 13px; font-weight: 700; color: var(--muted); }
    .escolha button[aria-checked='true'] { background: var(--ink-bg); border-color: var(--ink-bg); color: var(--accent); }
    .periodos { display: inline-flex; padding: 3px; gap: 2px; border-radius: 999px; background: var(--soft); }
    .periodos button { min-height: 44px; padding: 0 12px; border: 0; border-radius: 999px; background: transparent; font-size: 13px; font-weight: 700; color: var(--muted); }
    .periodos button[aria-checked='true'] { background: var(--ink-bg); color: var(--accent); }
    .grande { font-family: var(--font-display); font-size: 32px; font-weight: 700; line-height: 1; margin: 0; }
    .grande small { font-family: var(--font); font-size: 14px; font-weight: 500; color: var(--muted); }
    .variacao { align-self: flex-start; margin: 0; padding: 4px 12px; border-radius: 999px; background: var(--accent-soft); font-size: 14px; font-weight: 700; color: var(--accent-ink); }
    .variacao--vazia { padding: 0; background: none; font-weight: 400; color: var(--muted); }
    .resumo { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0; }
    .resumo dt { font-size: 12px; color: var(--muted); }
    .resumo dd { margin: 2px 0 0; font-size: 15px; font-weight: 700; color: var(--ink); }
    .nota { font-size: 12px; margin: 0; }
    .navegar { display: flex; align-items: center; justify-content: center; gap: 8px; }
    .seta { min-width: 44px; min-height: 44px; border: 0; border-radius: 999px; background: var(--soft); color: var(--ink); font-size: 22px; font-weight: 700; line-height: 1; }
    .seta:disabled { opacity: 0.35; }
    .janela { font-size: 13px; font-weight: 700; color: var(--muted); min-width: 110px; text-align: center; }
    .guia { stroke: var(--muted); stroke-width: 1; stroke-dasharray: 3 3; }
    .grafico { width: 100%; height: auto; display: block; }
    .grade { stroke: var(--soft); stroke-width: 1; }
    .valor { font-size: 11px; font-weight: 700; fill: var(--ink); font-family: var(--font); }
    .eixo { font-size: 11px; fill: var(--muted); font-family: var(--font); }
    .grad-topo { stop-color: var(--accent-ink); stop-opacity: 0.32; }
    .grad-base { stop-color: var(--accent-ink); stop-opacity: 0; }
    .linha-peso { fill: none; stroke: var(--accent-ink); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
    .ponto-peso { fill: var(--card); stroke: var(--accent-ink); stroke-width: 2; }
    .ponto-peso--ultimo { fill: var(--card); stroke-width: 3; }
    .halo-peso { fill: var(--accent-ink); fill-opacity: 0.18; }
  `,
})
export class PesoGrafico {
  private readonly peso = inject(PesoService);
  /** Registros de outra pessoa (amigo que compartilha o peso); sem isto, mostra os da própria pessoa. */
  readonly registros = input<RegistroPeso[] | null>(null);
  /** Sem o botão de registrar peso (o gráfico é de outra pessoa). */
  readonly somenteLeitura = input(false);
  private readonly medidas = inject(MedidasService);
  /** Peso ou massa muscular (esta só vem das medidas da própria pessoa). */
  protected readonly serie = signal<'peso' | 'musculo'>('peso');
  private readonly musculo = computed<RegistroPeso[]>(() =>
    this.medidas.registros().flatMap((r) => (typeof r.musculo === 'number' ? [{ data: r.data, kg: r.musculo }] : [])),
  );
  protected readonly temMusculo = computed(() => this.registros() === null && !this.somenteLeitura() && this.musculo().length > 0);
  protected readonly mostrandoMusculo = computed(() => this.temMusculo() && this.serie() === 'musculo');
  private readonly lista = computed(() => (this.mostrandoMusculo() ? this.musculo() : (this.registros() ?? this.peso.registros())));
  protected readonly atual = computed(() => this.lista().at(-1) ?? null);
  protected readonly registrando = signal(false);
  protected readonly periodos = PERIODOS;
  protected readonly periodo = signal<PeriodoPeso>('mes');
  protected readonly largura = LARGURA;
  protected readonly altura = ALTURA;
  protected readonly margem = MARGEM;
  private readonly hoje = new Date();
  protected readonly MARGEM_BASE_Y = MARGEM.base;
  /** Quantos períodos para trás: 0 é o período que termina hoje. */
  protected readonly deslocamento = signal(0);
  /** Data em que a janela termina: `hoje` recuado de uma semana, 30 dias ou 12 meses por passo. */
  private readonly referencia = computed(() => {
    const n = this.deslocamento();
    const h = this.hoje;
    switch (this.periodo()) {
      case 'semana': return new Date(h.getFullYear(), h.getMonth(), h.getDate() - 7 * n);
      case 'mes': return new Date(h.getFullYear(), h.getMonth(), h.getDate() - 30 * n);
      case 'ano': return new Date(h.getFullYear() - n, h.getMonth(), 1);
    }
  });

  protected readonly grafico = computed(() => {
    const s = serieDePeso(this.lista(), this.periodo(), this.referencia());
    const folga = s.maximo - s.minimo < 0.5 ? 1 : (s.maximo - s.minimo) * 0.2;
    const min = s.minimo - folga;
    const max = s.maximo + folga;
    const x = (v: number) => MARGEM.esq + v * (LARGURA - MARGEM.esq - MARGEM.dir);
    const y = (kg: number) => MARGEM.topo + (1 - (kg - min) / (max - min)) * (ALTURA - MARGEM.topo - MARGEM.base);
    const base = s.pontos.map((p) => ({ cx: x(p.x), cy: y(p.kg), kg: p.kg, rotulo: p.rotulo }));
    const mostrados = escolherRotulos(base.map((p) => p.cx));
    const datas = escolherRotulos(base.map((p) => p.cx));
    const pontos = base.map((p, i) => ({
      ...p,
      mostrar: mostrados.has(i),
      mostrarData: datas.has(i),
      ancora: p.cx < MARGEM.esq + 16 ? 'start' : p.cx > LARGURA - MARGEM.dir - 16 ? 'end' : 'middle',
    }));
    const caminho = caminhoSuave(pontos);
    const area = areaSuave(pontos, ALTURA - MARGEM.base);
    const media = s.pontos.length ? s.pontos.reduce((t, p) => t + p.kg, 0) / s.pontos.length : 0;
    const extremos = s.minimo === s.maximo ? [s.maximo] : [s.maximo, s.minimo];
    return {
      pontos,
      caminho,
      area,
      primeiro: s.pontos[0]?.kg ?? 0,
      media,
      linhas: extremos.map((kg) => ({ kg, y: y(kg) })),
      inicio: s.inicio,
      fim: s.fim,
      variacao: s.variacao,
      minimo: s.minimo,
      maximo: s.maximo,
    };
  });

  protected readonly textoVariacao = computed(() => {
    const v = this.grafico().variacao;
    if (v === null) return 'Registre mais pesos neste período para ver a variação.';
    const sufixo = PERIODOS.find((p) => p.valor === this.periodo())?.sufixo ?? '';
    if (v === 0) return `Sem variação ${sufixo}`;
    return `${v > 0 ? '+' : '−'}${formatarKg(Math.abs(v))} kg ${sufixo}`;
  });

  protected readonly descricao = computed(() => {
    const g = this.grafico();
    const n = g.pontos.length;
    return `Gráfico ${this.mostrandoMusculo() ? 'da massa muscular' : 'do peso'}: ${n} ${n === 1 ? 'registro' : 'registros'}, entre ${formatarKg(g.minimo)} e ${formatarKg(g.maximo)} kg. ${this.textoVariacao()}`;
  });

  protected trocarSerie(v: 'peso' | 'musculo'): void {
    this.serie.set(v);
    this.deslocamento.set(0);
  }

  protected escolher(p: PeriodoPeso): void {
    this.periodo.set(p);
    this.deslocamento.set(0);
  }

  protected mover(passo: number): void {
    this.deslocamento.update((n) => Math.max(0, n + passo));
  }

  protected nomePeriodo(): string {
    if (this.deslocamento() > 0) return 'neste período';
    return { semana: 'nesta semana', mes: 'neste mês', ano: 'neste ano' }[this.periodo()];
  }

  protected kg(v: number): string {
    return formatarKg(v);
  }

  protected data(iso: string): string {
    return dataCurta(iso, this.hoje);
  }
}
