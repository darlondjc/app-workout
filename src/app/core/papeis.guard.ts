import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { CloudService } from './cloud.service';
import { Papeis } from './papeis';

/** Espera o login e os papéis. Sem login a porta é a tela de entrada, como em `logado`. */
async function papeisDe(nuvem: CloudService, estado: string, router: Router): Promise<Papeis | ReturnType<Router['parseUrl']>> {
  void nuvem.iniciar();
  await nuvem.aguardarPronto();
  if (!nuvem.usuario()) return router.createUrlTree(['/entrar'], { queryParams: { voltar: estado } });
  return nuvem.papeisDoUsuario();
}

const ehPapeis = (r: unknown): r is Papeis => typeof r === 'object' && r !== null && 'admin' in r;

/** Painel do admin do sistema (cadastra professores e planos). Quem não é admin volta ao início. */
export const soAdmin: CanActivateFn = async (_r, estado) => {
  const nuvem = inject(CloudService);
  const router = inject(Router);
  if (!nuvem.configurado) return router.parseUrl('/');
  const p = await papeisDe(nuvem, estado.url, router);
  return !ehPapeis(p) ? p : p.admin || router.parseUrl('/');
};

/** Painel do professor (alunos, exames e fichas). */
export const soProfissional: CanActivateFn = async (_r, estado) => {
  const nuvem = inject(CloudService);
  const router = inject(Router);
  if (!nuvem.configurado) return router.parseUrl('/');
  const p = await papeisDe(nuvem, estado.url, router);
  return !ehPapeis(p) ? p : p.profissional !== null || router.parseUrl('/');
};

/**
 * Quem é acompanhado por um professor não cria nem importa fichas: a ficha (o conjunto de treinos) é do professor.
 * É regra de tela, não de segurança: as fichas pessoais ficam no documento da própria pessoa, que ela sempre pode gravar.
 */
export const semVinculo: CanActivateFn = async (_r, estado) => {
  const nuvem = inject(CloudService);
  const router = inject(Router);
  if (!nuvem.configurado) return true;
  const p = await papeisDe(nuvem, estado.url, router);
  return !ehPapeis(p) ? p : p.vinculo === null || router.parseUrl('/fichas');
};
