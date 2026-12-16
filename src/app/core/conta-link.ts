import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Avatar } from './avatar';
import { CloudService } from './cloud.service';
import { SocialService } from './social.service';

/** Avatar da própria pessoa, que leva ao Perfil. Não aparece sem conta. */
@Component({
  selector: 'app-conta-link',
  imports: [Avatar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (nuvem.usuario(); as u) {
      <a routerLink="/perfil" aria-label="Minha conta">
        <app-avatar [usuario]="social.meuUsuario() ?? u" [tamanho]="tamanho()" />
      </a>
    }
  `,
  styles: `
    :host { display: flex; }
    a { display: flex; border-radius: 50%; box-shadow: 0 0 0 2px var(--card), 0 0 0 3px var(--soft); }
  `,
})
export class ContaLink {
  protected readonly nuvem = inject(CloudService);
  protected readonly social = inject(SocialService);
  readonly tamanho = input(44);
}
