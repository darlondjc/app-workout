import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Dialogo } from '../core/dialogo';
import { TipoConquista, ordenarPorNivel } from '../core/medalhas';
import { MedalhasFaixa } from '../core/medalhas-faixa';
import { MedalhasGaleria } from '../core/medalhas-galeria';
import { MedalhasService } from '../core/medalhas.service';
import { PlanService } from '../core/plan.service';
import { MedidasGrafico } from '../core/medidas-grafico';
import { MedidasRegistro } from '../core/medidas-registro';
import { PesoGrafico } from '../core/peso-grafico';
import { Progress } from './progress';

/** As estatísticas da própria pessoa, nas páginas Desempenho (calendário, medalhas conquistadas e o resto) e Medidas (peso e medidas do corpo). */
@Component({
  selector: 'app-perfil-stats',
  imports: [Dialogo, MedalhasFaixa, MedalhasGaleria, MedidasGrafico, MedidasRegistro, PesoGrafico, Progress],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (secao() === 'medidas') {
      <div class="saude">
        <app-peso-grafico />
        <app-medidas-registro />
        <app-medidas-grafico />
      </div>
    } @else {
    <app-progress [historico]="plans.historico()" [semSaude]="true">
      <section class="medalhas" aria-labelledby="t-med">
        <div class="medalhas__topo">
          <h2 id="t-med" class="sub">Medalhas</h2>
          <button type="button" class="ver-todas" aria-haspopup="dialog" (click)="abrirGaleria(null)">Ver todas</button>
        </div>
        <app-medalhas-faixa [conquistas]="conquistas()" (abrir)="abrirGaleria($event)" />
      </section>
    </app-progress>
    }

    @if (galeriaAberta()) {
      <app-dialogo titulo="Medalhas" [subtitulo]="resumoConquistas()" (fechar)="fecharGaleria()">
        <app-medalhas-galeria [conquistas]="conquistas()" [foco]="foco()" [novas]="novasNaGaleria()" />
      </app-dialogo>
    }
  `,
  styles: `
    :host { display: block; }
    .saude { display: flex; flex-direction: column; gap: 10px; }
    .medalhas { display: flex; flex-direction: column; gap: 10px; }
    .medalhas__topo { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .sub { font-size: 18px; margin: 0; }
    .ver-todas { min-height: 44px; padding: 0; border: 0; background: none; font: inherit; font-size: 14px; font-weight: 700; color: var(--accent-ink); }
  `,
})
export class PerfilStats {
  /** Qual das duas páginas mostrar: o desempenho nos treinos ou as medidas do corpo. */
  readonly secao = input<'desempenho' | 'medidas'>('desempenho');

  protected readonly plans = inject(PlanService);
  private readonly medalhas = inject(MedalhasService);

  /** Medalhas guardadas no fim do último treino; a faixa mostra só as conquistadas. */
  protected readonly conquistas = computed(() => ordenarPorNivel(this.medalhas.conquistas()));
  protected readonly resumoConquistas = computed(() => {
    const degraus = this.conquistas().flatMap((c) => c.degraus);
    return `${degraus.filter((d) => d.conquistado).length} de ${degraus.length} níveis conquistados`;
  });

  protected readonly galeriaAberta = signal(false);
  protected readonly foco = signal<TipoConquista | null>(null);
  /** Novas congeladas enquanto a galeria está aberta (o realce fica até fechar). */
  protected readonly novasNaGaleria = signal<TipoConquista[]>([]);

  protected abrirGaleria(foco: TipoConquista | null): void {
    this.novasNaGaleria.set([...this.medalhas.idsNovos()]);
    this.foco.set(foco ?? this.medalhas.idsNovos()[0] ?? null);
    this.galeriaAberta.set(true);
  }

  protected fecharGaleria(): void {
    this.galeriaAberta.set(false);
    this.foco.set(null);
    this.medalhas.reconhecer();
  }
}
