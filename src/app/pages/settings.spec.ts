import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CloudService } from '../core/cloud.service';
import { SocialService } from '../core/social.service';
import { UpdateService } from '../core/update.service';
import { Settings } from './settings';

const LOG = [
  { versao: '1.2.0', data: '2026-10-20', titulo: 'Novidade atual', itens: ['Item A', 'Item B'] },
  { versao: '1.1.0', data: '2026-10-10', titulo: 'Antiga um', itens: ['Item C'] },
  { versao: '1.0.0', data: '2026-10-01', titulo: 'Antiga zero', itens: ['Item D'] },
];

describe('Settings', () => {
  let fixture: ComponentFixture<Settings>;
  const el = () => fixture.nativeElement as HTMLElement;
  const q = (s: string) => el().querySelector(s) as HTMLElement | null;

  function criar(logado: boolean): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: CloudService,
          useValue: {
            configurado: true,
            pronto: signal(true),
            usuario: signal(logado ? { uid: 'u', nome: 'Ana Souza', email: 'ana@x.com', foto: null } : null),
            online: signal(true),
            status: signal('ok'),
            erro: signal(''),
            ocupado: signal(false),
            iniciar: () => Promise.resolve(),
            sair: () => Promise.resolve(),
            entrar: () => Promise.resolve(),
          },
        },
        { provide: SocialService, useValue: { meuUsuario: signal(null), eu: signal({ fotoPropria: false }) } },
        {
          provide: UpdateService,
          useValue: { disponivel: false, pronta: signal(null), atualizando: signal(false), verificando: signal(false), ultimaVerificacao: signal(null), falhou: signal(false) },
        },
      ],
    });
    fixture = TestBed.createComponent(Settings);
    TestBed.inject(HttpTestingController).expectOne('data/changelog.json').flush(LOG);
    fixture.detectChanges();
  }

  const abrir = (aba: string) => {
    fixture.componentRef.setInput('aba', aba);
    fixture.detectChanges();
  };

  it('o Perfil traz só os dados, sem abas', () => {
    criar(false);
    expect(q('[role="tablist"]')).toBeNull();
    expect(q('h1')?.textContent).toBe('Perfil');
    expect(q('#t-conta')).not.toBeNull();
    expect(q('.resumo')).toBeNull();
    expect(q('app-peso-registro')).toBeNull();
  });

  it('Desempenho e Medidas são páginas próprias', () => {
    criar(false);
    abrir('desempenho');
    expect(q('h1')?.textContent).toBe('Desempenho');
    expect(q('app-perfil-stats')).not.toBeNull();
    expect(q('app-peso-grafico')).toBeNull();
    expect(q('#t-conta')).toBeNull();
    abrir('medidas');
    expect(q('h1')?.textContent).toBe('Medidas');
    expect(q('app-peso-grafico')).not.toBeNull();
    expect(q('app-medidas-grafico [aria-haspopup="dialog"]')).not.toBeNull();
    expect(q('app-progress')).toBeNull();
  });

  it('Ajustes traz aparência, fichas e versão; o Perfil não', () => {
    criar(true);
    expect(q('#t-tema')).toBeNull();
    abrir('ajustes');
    expect(q('h1')?.textContent).toBe('Ajustes');
    expect(q('#t-tema')).not.toBeNull();
    expect(q('#t-fichas')).not.toBeNull();
    expect(q('#t-versao')).not.toBeNull();
    expect(q('#t-conta')).toBeNull();
  });

  it('o compartilhamento do peso e os documentos ficam no Perfil', () => {
    criar(true);
    expect(q('[role="switch"]')?.getAttribute('aria-label')).toContain('Compartilhar o gráfico de peso');
    expect(q('a[href="/privacidade"]')).not.toBeNull();
    expect(q('a[href="/termos"]')).not.toBeNull();
    abrir('ajustes');
    expect(q('[role="switch"]')).toBeNull();
    expect(q('a[href="/privacidade"]')).toBeNull();
  });

  it('mostra o ícone de sair no canto do Perfil só com a conta conectada', () => {
    criar(true);
    expect(q('header .sair-icone')?.getAttribute('aria-label')).toBe('Sair da conta');
    expect(q('#t-conta')?.textContent?.trim()).toBe('Conta');
  });

  it('sem conta não mostra o botão de sair', () => {
    criar(false);
    expect(q('header .sair-icone')).toBeNull();
  });

  it('pede confirmação antes de sair', () => {
    criar(true);
    q('header .sair-icone')!.click();
    fixture.detectChanges();
    expect(q('app-dialogo')?.textContent).toContain('Sair da conta?');
  });

  it('abre a foto em um diálogo com o botão de alterar', () => {
    criar(true);
    expect(q('app-dialogo')).toBeNull();
    q('.foto')!.click();
    fixture.detectChanges();
    expect(q('app-dialogo')?.textContent).toContain('Foto de perfil');
    expect(q('app-dialogo app-foto-botao')).not.toBeNull();
  });

  it('resume a versão atual e guarda as anteriores no link', () => {
    criar(true);
    abrir('ajustes');
    expect(q('.resumo')?.textContent).toContain('Novidade atual');
    expect(q('.resumo')?.textContent).toContain('Item B');
    const link = q('.historico > summary');
    expect(link?.textContent?.trim()).toBe('Versões anteriores (2)');
    expect(el().querySelectorAll('.versao-item').length).toBe(2);
    expect((q('.historico') as HTMLDetailsElement).open).toBeFalse();
  });
});
