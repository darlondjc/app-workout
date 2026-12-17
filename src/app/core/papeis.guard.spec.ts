import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { CloudService } from './cloud.service';
import { Papeis, SEM_PAPEIS, normalizarEmail, emailValido } from './papeis';
import { semVinculo, soAdmin, soProfissional } from './papeis.guard';

const PROF = { email: 'p@x.com', nome: 'P', planoId: 'a', situacao: 'ativo' as const, criadoEm: 1 };
const VINCULO = { alunoId: 'A', profissional: 'p@x.com', aceiteEm: 1 };

describe('papéis: guardas de rota', () => {
  function rodar(guarda: CanActivateFn, nuvem: { configurado?: boolean; usuario?: unknown; papeis?: Papeis }): Promise<boolean | string> {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: CloudService,
          useValue: {
            configurado: nuvem.configurado ?? true,
            iniciar: () => Promise.resolve(),
            aguardarPronto: () => Promise.resolve(),
            usuario: () => ('usuario' in nuvem ? nuvem.usuario : { uid: 'u' }),
            papeisDoUsuario: () => Promise.resolve(nuvem.papeis ?? SEM_PAPEIS),
          },
        },
      ],
    });
    return TestBed.runInInjectionContext(async () => {
      const r = await guarda({} as ActivatedRouteSnapshot, { url: '/pro' } as RouterStateSnapshot);
      return r instanceof UrlTree ? TestBed.inject(Router).serializeUrl(r) : (r as boolean);
    });
  }

  it('soAdmin: só passa quem é admin; os outros voltam ao início', async () => {
    expect(await rodar(soAdmin, { papeis: { ...SEM_PAPEIS, admin: true } })).toBeTrue();
    expect(await rodar(soAdmin, { papeis: { ...SEM_PAPEIS, profissional: PROF } })).toBe('/');
  });

  it('soProfissional: só passa professor', async () => {
    expect(await rodar(soProfissional, { papeis: { ...SEM_PAPEIS, profissional: PROF } })).toBeTrue();
    expect(await rodar(soProfissional, { papeis: SEM_PAPEIS })).toBe('/');
    expect(await rodar(soProfissional, { papeis: { ...SEM_PAPEIS, admin: true } })).toBe('/');
  });

  it('sem login, os painéis levam à entrada guardando o destino', async () => {
    expect(await rodar(soAdmin, { usuario: null })).toBe('/entrar?voltar=%2Fpro');
    expect(await rodar(soProfissional, { usuario: null })).toBe('/entrar?voltar=%2Fpro');
  });

  it('sem Firebase configurado, os painéis ficam fechados e o app segue como sempre', async () => {
    expect(await rodar(soAdmin, { configurado: false })).toBe('/');
    expect(await rodar(soProfissional, { configurado: false })).toBe('/');
    expect(await rodar(semVinculo, { configurado: false })).toBeTrue();
  });

  it('semVinculo: aluno acompanhado por professor não cria ficha, mas professor sem vínculo cria', async () => {
    expect(await rodar(semVinculo, { papeis: { ...SEM_PAPEIS, vinculo: VINCULO } })).toBe('/fichas');
    expect(await rodar(semVinculo, { papeis: SEM_PAPEIS })).toBeTrue();
    expect(await rodar(semVinculo, { papeis: { ...SEM_PAPEIS, profissional: PROF } })).toBeTrue();
  });
});

describe('papéis: e-mail', () => {
  it('compara sempre em minúsculas e sem espaços', () => {
    expect(normalizarEmail('  Ana@X.com ')).toBe('ana@x.com');
    expect(emailValido(' Ana@X.com ')).toBeTrue();
    expect(emailValido('ana@')).toBeFalse();
    expect(emailValido('ana x@y.com')).toBeFalse();
  });
});
