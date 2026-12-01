import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CloudService } from '../core/cloud.service';
import { Carregando } from '../core/spinner';

@Component({
  selector: 'app-login',
  imports: [Carregando, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="entrada">
      <div class="arte" aria-hidden="true">
        <img src="login/arte.webp" alt="" fetchpriority="high" decoding="async" />
      </div>

      <div class="marca">
        <img class="logo" src="icons/icon-192x192.png" width="88" height="88" alt="" />
        <h1>App <b>Workout</b></h1>
      </div>

      <div class="acoes">
        @if (!nuvem.pronto()) {
          <app-carregando texto="Verificando conta…" />
        } @else if (!email()) {
          <button type="button" class="botao apple" [disabled]="nuvem.ocupado()" (click)="nuvem.entrar('apple')">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path fill="currentColor" d="M16.37 1.43c0 1.14-.42 2.2-1.12 2.98-.76.84-1.99 1.5-3.03 1.42-.13-1.1.4-2.24 1.08-2.97.76-.82 2.07-1.43 3.07-1.43zm3.9 16.2c-.55 1.26-.82 1.82-1.52 2.93-.99 1.55-2.38 3.48-4.1 3.5-1.53.01-1.93-1-4.01-.99-2.08.01-2.52 1.01-4.05.99-1.72-.02-3.04-1.76-4.03-3.31C-.2 16.5-.5 11.4 1.7 8.46c1.56-2.08 4.03-3.3 6.35-3.3 2.36 0 3.84 1.01 5.79 1.01 1.89 0 3.04-1.01 5.77-1.01 2.06 0 4.24 1.12 5.8 3.06-5.1 2.8-4.27 10.1-.14 10.31z" transform="translate(0 -.5) scale(.96)"/>
            </svg>
            <span>Continuar com Apple</span>
            @if (nuvem.ultimoLogin() === 'apple') {
              <small class="selo">Último login</small>
            }
          </button>

          <button type="button" class="botao google" [disabled]="nuvem.ocupado()" (click)="nuvem.entrar('google')">
            <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/>
              <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/>
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/>
            </svg>
            <span>Continuar com Google</span>
            @if (nuvem.ultimoLogin() === 'google') {
              <small class="selo">Último login</small>
            }
          </button>

          <button type="button" class="botao email" [disabled]="nuvem.ocupado()" (click)="abrirEmail()">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M3 6h18v12H3zM3 7l9 6 9-6"/>
            </svg>
            <span>Continuar com e-mail</span>
            @if (nuvem.ultimoLogin() === 'email') {
              <small class="selo">Último login</small>
            }
          </button>
        } @else if (nuvem.linkEnviado()) {
          <div class="passo" role="status">
            <h2>Veja seu e-mail</h2>
            <p>Mandamos um link para <b>{{ endereco() }}</b>. Abra-o neste aparelho para entrar.</p>
            <button type="button" class="botao email" (click)="voltar()">Usar outro jeito de entrar</button>
          </div>
        } @else {
          <form class="passo" (ngSubmit)="enviar()">
            <h2>Seu e-mail</h2>
            <label class="sr" for="login-email">E-mail</label>
            <input
              id="login-email"
              name="email"
              type="email"
              inputmode="email"
              autocomplete="email"
              placeholder="voce@exemplo.com"
              required
              [ngModel]="endereco()"
              (ngModelChange)="endereco.set($event)"
            />
            <button type="submit" class="botao google" [disabled]="nuvem.ocupado() || !endereco().trim()">
              {{ nuvem.ocupado() ? 'Enviando…' : 'Enviar link de acesso' }}
            </button>
            <button type="button" class="botao email" (click)="voltar()">Voltar</button>
          </form>
        }

        @if (nuvem.erro()) {
          <p class="erro" role="alert">{{ nuvem.erro() }}</p>
          @if (nuvem.usuario() === null && !nuvem.carregado()) {
            <button type="button" class="tentar" (click)="nuvem.iniciar()">Tentar de novo</button>
          }
        }

        <p class="legal">
          <a routerLink="/privacidade">Política de Privacidade</a> • <a routerLink="/termos">Termos de Uso</a>
        </p>
      </div>
    </section>
  `,
  styles: `
    .entrada {
      position: relative;
      min-height: 100dvh;
      box-sizing: border-box;
      background: #14171a;
      color: #fff;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .arte {
      position: absolute;
      inset: 0 0 auto 0;
      height: 70dvh;
    }
    .arte img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center top;
      display: block;
    }
    .arte::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(to bottom, transparent 40%, #14171a 100%);
    }
    .marca {
      position: relative;
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      gap: 12px;
      padding: 32px 24px 28px;
      text-align: center;
    }
    .logo {
      border-radius: 20px;
      box-shadow: 0 8px 28px rgb(0 0 0 / 0.45);
    }
    h1 {
      font-family: var(--font-display);
      font-size: 32px;
      letter-spacing: -0.02em;
      text-shadow: 0 2px 16px rgb(0 0 0 / 0.6);
    }
    h1 b {
      color: var(--accent);
    }
    .acoes {
      position: relative;
      width: 100%;
      max-width: 400px;
      margin: 0 auto;
      box-sizing: border-box;
      padding: 0 24px calc(20px + env(safe-area-inset-bottom));
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .botao {
      position: relative;
      box-sizing: border-box;
      width: 100%;
      height: 56px;
      border-radius: 14px;
      border: 1px solid transparent;
      font: inherit;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      cursor: pointer;
      transition: transform 0.08s, background-color 0.15s, opacity 0.15s;
    }
    .botao:active:not(:disabled) {
      transform: scale(0.98);
    }
    .botao:disabled {
      opacity: 0.55;
      cursor: default;
    }
    .botao:focus-visible,
    .tentar:focus-visible,
    .legal a:focus-visible,
    input:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    .apple {
      background: #000;
      color: #fff;
      border-color: rgb(255 255 255 / 0.28);
    }
    .apple:hover:not(:disabled) {
      background: #1a1a1a;
    }
    .google {
      background: #fff;
      color: #1f1f1f;
      border-color: #dadce0;
    }
    .google:hover:not(:disabled) {
      background: #f1f3f4;
    }
    .email {
      background: transparent;
      color: #fff;
      border-color: rgb(255 255 255 / 0.4);
    }
    .email:hover:not(:disabled) {
      background: rgb(255 255 255 / 0.08);
    }
    .selo {
      position: absolute;
      top: -9px;
      right: 14px;
      font-size: 11px;
      font-weight: 700;
      line-height: 1;
      padding: 4px 8px;
      border-radius: 999px;
      background: var(--accent);
      color: #14171a;
    }
    .passo {
      display: flex;
      flex-direction: column;
      gap: 16px;
      text-align: center;
    }
    .passo h2 {
      font-family: var(--font-display);
      font-size: 22px;
    }
    .passo p {
      color: #c9d0ca;
      line-height: 1.45;
    }
    .passo input {
      height: 56px;
      box-sizing: border-box;
      border-radius: 14px;
      border: 1px solid rgb(255 255 255 / 0.4);
      background: rgb(255 255 255 / 0.08);
      color: #fff;
      font: inherit;
      padding: 0 16px;
    }
    .sr {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .erro {
      font-size: 14px;
      color: #ffb4ab;
      text-align: center;
    }
    .tentar {
      background: none;
      border: 0;
      color: var(--accent);
      font: inherit;
      text-decoration: underline;
      min-height: 44px;
    }
    .legal {
      margin-top: 4px;
      font-size: 12px;
      color: #8d958f;
      text-align: center;
    }
    .legal a {
      color: inherit;
      display: inline-block;
      padding: 8px 2px;
    }
  `,
})
export class Login {
  protected readonly nuvem = inject(CloudService);
  private readonly router = inject(Router);
  protected readonly email = signal(false);
  protected readonly endereco = signal('');

  constructor() {
    void this.nuvem.iniciar().then(() => this.nuvem.concluirLinkEmail());
    // Guarda para onde a pessoa queria ir (ex.: um convite): o login por redirecionamento recarrega o app e perde o endereço.
    const pedido = inject(ActivatedRoute).snapshot.queryParamMap.get('voltar');
    if (pedido && pedido.startsWith('/') && !pedido.startsWith('//')) guardarDestino(pedido);
    effect(() => {
      if (this.nuvem.usuario()) void this.router.navigateByUrl(lerDestino() ?? '/', { replaceUrl: true });
    });
  }

  protected abrirEmail(): void {
    this.email.set(true);
  }

  protected voltar(): void {
    this.email.set(false);
    this.nuvem.linkEnviado.set(false);
  }

  protected enviar(): void {
    const e = this.endereco().trim();
    if (e) void this.nuvem.enviarLinkEmail(e);
  }
}

const CHAVE_DESTINO = 'app-workout:voltar';

function guardarDestino(url: string): void {
  try {
    sessionStorage.setItem(CHAVE_DESTINO, url);
  } catch {
    // sem armazenamento: o destino vale só até recarregar
  }
}

/** Destino guardado antes do login, uma vez só. */
function lerDestino(): string | null {
  try {
    const url = sessionStorage.getItem(CHAVE_DESTINO);
    sessionStorage.removeItem(CHAVE_DESTINO);
    return url;
  } catch {
    return null;
  }
}
