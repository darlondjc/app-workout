import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { dataCurta, diasParaVencer, emAviso, textoDoPrazo } from '../core/ciclo';
import { AtividadeDialogo } from '../core/atividade-dialogo';
import { resumoAtividade } from '../core/atividade';
import { Avatar } from '../core/avatar';
import { BarraTopo } from '../core/barra-topo';
import { SessaoPropria } from '../core/sessao-propria';
import { CloudService } from '../core/cloud.service';
import { Dialogo } from '../core/dialogo';
import { ExercicioDialogo } from '../core/exercicio-dialogo';
import { ExerciseService } from '../core/exercise.service';
import { Icon } from '../core/icon';
import { MedalhasGaleria } from '../core/medalhas-galeria';
import { NOMES_NIVEL, TipoConquista, formatarProgresso, historicoDeRecordes, ordenarPorNivel, proximaConquista } from '../core/medalhas';
import { MedalhasService } from '../core/medalhas.service';
import { FaixaExercicios } from '../core/faixa-exercicios';
import { MedalhasFaixa } from '../core/medalhas-faixa';
import { lerMeta, metaPadrao } from '../core/meta';
import { SocialService } from '../core/social.service';
import { PlanService, dataLocal } from '../core/plan.service';
import { AtividadeRegistro, ItemFicha, Sessao } from '../core/models';
import { ToastService } from '../core/toast.service';
import { caloriasDaSessao, kcalNumero } from '../core/calorias';
import { PesoService } from '../core/peso.service';
import { deIso, dias, recordesDaSessao, treinosNaSemana, treinosPorDia, volumeSessao } from '../core/stats';

/** Na tela inicial, só as medalhas ganhas nesta janela (hoje e os 6 dias anteriores). */
const DIAS_DE_MEDALHAS_RECENTES = 7;

const LETRAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const DIAS = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo'];

@Component({
  selector: 'app-home',
  imports: [RouterLink, Icon, Avatar, BarraTopo, Dialogo, ExercicioDialogo, SessaoPropria, MedalhasGaleria, MedalhasFaixa, FaixaExercicios, AtividadeDialogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  protected readonly plans = inject(PlanService);

  /** Aviso do ciclo da ficha: falta pouco para vencer, ou todas as fichas venceram. */
  protected readonly aviso = computed(() => {
    const hoje = this.plans.hoje();
    const perto = this.plans
      .blocosAtivos()
      .filter((b) => emAviso(b, hoje))
      .sort((x, y) => (diasParaVencer(x, hoje) ?? 0) - (diasParaVencer(y, hoje) ?? 0))[0];
    if (perto) {
      const dias = diasParaVencer(perto, hoje) ?? 0;
      return { chave: perto.chave, fichaId: perto.fichas[0].id, renovar: false, titulo: `${perto.nome}: ${textoDoPrazo(dias).toLowerCase()}`, texto: `A ficha vale até ${dataCurta(perto.fim ?? '')}. Estenda o prazo ou crie uma nova.` };
    }
    if (this.plans.blocosAtivos().length === 0) {
      const v = this.plans.blocosVencidos()[0];
      if (v) return { chave: v.chave, fichaId: v.fichas[0].id, renovar: true, titulo: `${v.nome} venceu`, texto: `Terminou em ${dataCurta(v.fim ?? '')}. Renove por mais ${this.plans.mesesPadrao()} meses ou crie uma nova.` };
    }
    return null;
  });

  protected renovar(chave: string): void {
    this.plans.reativarBloco(chave);
  }
  protected readonly exercicios = inject(ExerciseService);
  /** Os exercícios do treino de hoje, para a faixa de fotos. */
  protected readonly idsHoje = computed(() => this.plans.proxima()?.itens.map((i) => i.exerciseId) ?? []);

  protected grupos(itens: { exerciseId: string }[]): string[] {
    return this.exercicios.gruposDe(itens.map((i) => i.exerciseId));
  }

  private readonly agora = new Date();
  protected readonly hojeISO = dataLocal(this.agora);

  protected readonly nuvem = inject(CloudService);
  protected readonly social = inject(SocialService);
  private readonly peso = inject(PesoService);
  protected readonly primeiroNome = computed(() => this.nuvem.usuario()?.nome.trim().split(/\s+/)[0] ?? '');

  protected readonly saudacao =
    this.agora.getHours() < 12 ? 'Bom dia' : this.agora.getHours() < 18 ? 'Boa tarde' : 'Boa noite';

  protected readonly dataTexto = (() => {
    const t = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(this.agora);
    return t.charAt(0).toUpperCase() + t.slice(1);
  })();

  protected readonly semana = computed(() => {
    const porDia = treinosPorDia(this.plans.historico());
    const hoje = dataLocal(this.agora);
    const diaDaSemana = (this.agora.getDay() + 6) % 7; // segunda = 0
    return LETRAS.map((letra, i) => {
      const d = new Date(this.agora);
      d.setDate(this.agora.getDate() - diaDaSemana + i);
      const data = dataLocal(d);
      const total = porDia.get(data) ?? 0;
      const feito = total > 0;
      const ehHoje = data === hoje;
      return {
        letra,
        data,
        feito,
        total,
        hoje: ehHoje,
        descricao: `${DIAS[i]}${ehHoje ? ' (hoje)' : ''}: ${total > 1 ? `${total} treinos feitos` : feito ? 'treino feito' : 'sem treino'}`,
      };
    });
  });

  /** Último treino concluído hoje; a atividade só aparece quando não houve treino de ficha no dia. */
  private readonly sessaoHoje = computed(() => {
    const hoje = this.plans.historico().filter((s) => s.data === this.hojeISO);
    return hoje.filter((s) => s.fichaId).at(-1) ?? hoje.at(-1) ?? null;
  });

  /** Já treinou hoje e não há outro treino em curso: a tela mostra o resumo no lugar do botão de iniciar. */
  protected readonly concluidoHoje = computed(() => this.sessaoHoje() !== null && !this.plans.emAndamento());

  protected readonly titulo = computed(() => {
    const nome = this.primeiroNome() ? `, ${this.primeiroNome()}` : '';
    return this.concluidoHoje() ? `${this.saudacao}${nome}, treino de hoje feito!` : `${this.saudacao}${nome}, bora treinar?`;
  });

  protected readonly resumoHoje = computed(() => {
    const sessao = this.sessaoHoje();
    if (!sessao) return null;
    if (sessao.atividade) {
      return { sessao, nome: sessao.atividade.nome, atividade: resumoAtividade(sessao.atividade), exercicios: 0, series: 0, volume: 0, kcal: this.kcalDe(sessao), textoRecordes: '' };
    }
    const registros = sessao.registros ?? [];
    const nomes = recordesDaSessao(this.plans.historico(), sessao).map((r) => this.nomeExercicio(r.exerciseId));
    const mostrados = nomes.slice(0, 2).join(', ');
    const resto = nomes.length - 2;
    const lista = resto > 0 ? `${mostrados} e mais ${resto}` : mostrados;
    return {
      sessao,
      atividade: '',
      nome: sessao.fichaNome ?? this.plans.get(sessao.fichaId)?.nome ?? 'Treino',
      exercicios: registros.length,
      series: registros.reduce((t, r) => t + r.series.length, 0),
      volume: volumeSessao(sessao),
      kcal: this.kcalDe(sessao),
      textoRecordes: nomes.length === 0 ? '' : `${nomes.length === 1 ? 'Novo recorde' : nomes.length + ' novos recordes'}: ${lista}`,
    };
  });

  /** Mesma meta da tela de estatísticas (a escolhida lá, ou o número de fichas). */
  private readonly metaSalva = lerMeta();
  protected readonly meta = computed(() => this.metaSalva ?? metaPadrao(this.plans.fichas().length));
  protected readonly treinosSemana = computed(() => treinosNaSemana(this.plans.historico(), this.agora));
  /** Meta da semana cumprida: a barra dos dias ganha destaque. */
  protected readonly metaBatida = computed(() => this.treinosSemana() >= this.meta());
  /** Complemento curto do "N de M treinos": quanto falta, ou que a meta foi batida. */
  protected readonly faltaMeta = computed(() => {
    const falta = this.meta() - this.treinosSemana();
    return falta <= 0 ? ' · meta batida' : ` · falta${falta === 1 ? '' : 'm'} ${falta}`;
  });
  protected readonly percentualMeta = computed(() => Math.min(100, Math.round((this.treinosSemana() / this.meta()) * 100)));

  private readonly medalhas = inject(MedalhasService);
  /** Medalhas guardadas no fim do último treino (nada é recalculado a cada tela). */
  protected readonly conquistas = computed(() => ordenarPorNivel(this.medalhas.conquistas()));
  protected readonly novasIds = this.medalhas.idsNovos;
  /** Medalhas cujo nível atual foi ganho nos últimos 7 dias; as mais novas primeiro. O resto fica em "Ver todas". */
  protected readonly recentes = computed(() => {
    const hoje = deIso(dataLocal(this.agora));
    return this.conquistas()
      .filter((c) => c.nivel && c.dataDoNivel && dias(deIso(c.dataDoNivel), hoje) < DIAS_DE_MEDALHAS_RECENTES)
      .sort((a, b) => b.dataDoNivel!.localeCompare(a.dataDoNivel!));
  });
  protected readonly proxima = computed(() => proximaConquista(this.conquistas()));
  /** As outras fichas em uso: a do treino de hoje já aparece no card de cima (ou como "próximo treino"), então não se repete. */
  protected readonly outrasFichas = computed(() => {
    const hoje = this.plans.proxima()?.id;
    return this.plans.fichasEmUso().filter((f) => f.id !== hoje).slice(0, 3);
  });
  protected readonly nomes = NOMES_NIVEL;
  protected readonly resumoConquistas = computed(() => {
    const degraus = this.conquistas().flatMap((c) => c.degraus);
    return `${degraus.filter((d) => d.conquistado).length} de ${degraus.length} níveis conquistados`;
  });
  protected readonly recordesRecentes = computed(() =>
    historicoDeRecordes(this.plans.historico())
      .slice(-5)
      .reverse()
      .map((r) => ({ nome: this.nomeExercicio(r.exerciseId), carga: r.carga, data: r.data })),
  );

  protected readonly galeriaAberta = signal(false);
  protected readonly focoGaleria = signal<TipoConquista | null>(null);
  /** Novas congeladas enquanto a galeria está aberta (o realce fica até fechar). */
  protected readonly novasNaGaleria = signal<TipoConquista[]>([]);

  protected abrirGaleria(foco: TipoConquista | null): void {
    this.novasNaGaleria.set([...this.novasIds()]);
    // Sem medalha tocada, mas com novas: vai até a primeira nova.
    this.focoGaleria.set(foco ?? this.novasIds()[0] ?? null);
    this.galeriaAberta.set(true);
  }

  protected fecharGaleria(): void {
    this.galeriaAberta.set(false);
    this.focoGaleria.set(null);
    this.medalhas.reconhecer();
  }
  protected readonly sessaoAberta = signal(false);
  protected readonly adicionandoAtividade = signal(false);
  private readonly toast = inject(ToastService);

  /** Grava a atividade (que vale como o treino do dia) e manda a foto, se houver, para a timeline. */
  protected adicionarAtividade(dados: { atividade: AtividadeRegistro; foto: string | null }): void {
    const id = this.plans.registrarAtividade(dados.atividade, dados.foto !== null);
    this.medalhas.aposTreino(id);
    if (dados.foto) void this.social.salvarFoto(id, dados.foto);
    this.adicionandoAtividade.set(false);
    this.toast.mostrar(`${dados.atividade.nome} registrada!`);
  }
  protected readonly exercicioAberto = signal<string | null>(null);

  protected readonly exerciciosAbertos = signal(false);

  /** "3 × 12 · 20 kg", ou "1 × 20 min" no cardio. */
  protected prescricao(i: ItemFicha): string {
    if (i.unidade === 'min') return `${i.series} × ${i.reps} min`;
    return `${i.series} × ${i.reps}${i.carga > 0 ? ` · ${i.carga.toLocaleString('pt-BR')} kg` : ''}`;
  }

  protected nomeExercicio(id: string): string {
    const e = this.exercicios.get(id);
    return e ? this.exercicios.nome(e) : id;
  }

  protected progresso(id: TipoConquista, atual: number, alvo: number): string {
    return formatarProgresso(id, atual, alvo);
  }

  /** Calorias estimadas do treino de hoje (número cru, para o detalhe do treino). */
  protected readonly kcalHoje = computed(() => {
    const s = this.sessaoHoje();
    return s ? caloriasDaSessao(s, this.peso.registros()) : null;
  });
  /** Sem nenhum peso registrado: o card de hoje convida a registrar. */
  protected readonly semPeso = computed(() => this.peso.registros().length === 0);

  /** Calorias estimadas do treino de hoje já arredondadas ("235"), ou `null` sem peso registrado ou sem duração. */
  private kcalDe(sessao: Sessao): string | null {
    const k = caloriasDaSessao(sessao, this.peso.registros());
    return k === null ? null : kcalNumero(k);
  }

  protected carga(kg: number): string {
    return kg >= 1000 ? `${(kg / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} t` : `${Math.round(kg)} kg`;
  }
}
