import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, convertToParamMap, provideRouter } from '@angular/router';
import { routes, semAbas } from './app.routes';

describe('rotas de Perfil, Desempenho, Medidas e Ajustes', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  const destino = (query: Record<string, string>) => {
    const rota = { queryParamMap: convertToParamMap(query) } as ActivatedRouteSnapshot;
    const r = TestBed.runInInjectionContext(() => semAbas(rota, {} as RouterStateSnapshot));
    return r === true ? true : TestBed.inject(Router).serializeUrl(r as never);
  };

  it('os links das abas antigas levam às páginas próprias', () => {
    expect(destino({ aba: 'stats' })).toBe('/desempenho');
    expect(destino({ aba: 'ajustes' })).toBe('/ajustes');
    expect(destino({})).toBeTrue();
    expect(destino({ aba: '/outro' })).toBeTrue();
  });

  it('os caminhos antigos /stats, /estatisticas e /progresso redirecionam para /desempenho', () => {
    for (const caminho of ['stats', 'estatisticas', 'progresso']) {
      expect(routes.find((r) => r.path === caminho)?.redirectTo).toBe('desempenho');
    }
  });
});
