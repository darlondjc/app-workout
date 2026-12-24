import { Component, computed, effect, inject, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter, map } from 'rxjs';
import { CloudService } from './core/cloud.service';
import { ContaLink } from './core/conta-link';
import { Icon } from './core/icon';
import { NavegacaoService } from './core/navegacao.service';
import { TemaService } from './core/tema.service';
import { SocialService } from './core/social.service';
import { LoadingService } from './core/loading.service';
import { PrecargaService } from './core/precarga.service';
import { ToastService } from './core/toast.service';
import { UpdateService } from './core/update.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, ContaLink],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly router = inject(Router);
  protected readonly toast = inject(ToastService);
  protected readonly loading = inject(LoadingService);
  protected readonly update = inject(UpdateService);
  protected readonly nuvem = inject(CloudService);
  protected readonly social = inject(SocialService); // acompanha a timeline desde o início, para avisar na aba Social
  private readonly tema = inject(TemaService); // aplica o tema escolhido e acompanha o do aparelho
  private readonly navegacao = inject(NavegacaoService); // começa a contar as telas desde a primeira
  private readonly precarga = inject(PrecargaService); // guarda as imagens das fichas para treinar sem internet

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  constructor() {
    // O Safari do iPhone só aplica `:active` (o botão afundando) se a página escuta o toque.
    document.addEventListener('touchstart', () => undefined, { passive: true });
    // Segurar um link, imagem ou botão abriria o menu do navegador ("abrir em nova aba"...); aqui é um app.
    document.addEventListener('contextmenu', (e) => {
      const alvo = e.target as Element | null;
      if (alvo?.closest?.('a, img, button, svg') && !alvo.closest('input, textarea, [contenteditable]')) e.preventDefault();
    });
    // No iPhone, sacudir o aparelho oferece "Desfazer digitação" enquanto o histórico do último campo editado existir,
    // mesmo sem nenhum campo na tela. Ao sair do campo, reatribuir o valor zera esse histórico (o valor final é o mesmo).
    document.addEventListener('focusout', (e) => {
      const el = e.target;
      const texto = el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && ['text', 'number', 'search'].includes(el.type));
      if (!texto) return;
      const v = el.value;
      el.value = `${v} `;
      el.value = v;
    });
    // Exercícios sem foto (os acrescentados à mão) têm o arquivo da imagem ausente: troca por uma imagem-padrão, uma vez só.
    document.addEventListener(
      'error',
      (e) => {
        const img = e.target;
        if (img instanceof HTMLImageElement && img.src.includes('/exercises/') && !img.src.includes('_sem-foto')) {
          img.src = 'exercises/_sem-foto.svg';
        }
      },
      true,
    );
    // Quando a internet volta, avisa que o que ficou guardado no aparelho está sendo enviado.
    let estavaOffline = !this.nuvem.online();
    effect(() => {
      const online = this.nuvem.online();
      untracked(() => {
        if (online && estavaOffline) this.toast.informar('Conexão de volta. Sincronizando seus dados…');
        estavaOffline = !online;
      });
    });
    // Se a sessão terminar (ou sair da conta), volta para a tela de login. Na abertura do app quem manda para o login é o
    // guard da rota, que guarda para onde a pessoa queria ir (um convite, por exemplo); por isso espera a primeira navegação.
    effect(() => {
      if (this.nuvem.configurado && this.nuvem.pronto() && !this.nuvem.usuario() && this.router.navigated && !this.deEntrada()) {
        void this.router.navigateByUrl('/entrar', { replaceUrl: true });
      }
    });
    // Trocar de tela pode baixar o código da página (carregamento sob demanda).
    this.router.events.subscribe((e) => {
      if (e instanceof NavigationStart) this.loading.iniciar();
      else if (
        e instanceof NavigationEnd ||
        e instanceof NavigationCancel ||
        e instanceof NavigationError
      ) {
        this.loading.concluir();
      }
    });
  }

  /** Telas abertas sem conta: login e os textos legais ligados a ele. */
  private deEntrada(): boolean {
    const u = this.url();
    return u.startsWith('/entrar') || u.startsWith('/privacidade') || u.startsWith('/termos');
  }

  /** Faixa "sem conexão": o treino continua funcionando e o que for feito sincroniza ao voltar. */
  protected readonly mostrarOffline = computed(() => !this.nuvem.online() && !this.deEntrada());

  /** Não interrompe o treino em andamento com o aviso de atualização. */
  protected readonly mostrarAviso = computed(() => !this.url().startsWith('/treino') && !this.deEntrada());

  protected readonly maisAtivo = computed(() => /^\/(desempenho|medidas|ajustes)([?#]|$)/.test(this.url()));

  /** Avatar no canto de todas as telas, menos a Início (tem o seu), o Perfil (ali fica o sair) e o treino (tela de foco). */
  protected readonly mostrarConta = computed(() => !!this.nuvem.usuario() && !this.deEntrada() && !/^\/(perfil)?([?#]|$)|^\/treino\//.test(this.url()));
  protected readonly naFoto = computed(() => this.url().startsWith('/exercicio'));

  /** A barra de abas some nas telas de foco (detalhe do exercício e treino). */
  protected readonly mostrarAbas = computed(() => {
    const u = this.url();
    return !u.startsWith('/exercicio') && !u.startsWith('/treino') && !this.deEntrada();
  });
}
