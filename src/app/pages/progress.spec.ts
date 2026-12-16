import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Sessao } from '../core/models';
import { dataLocal } from '../core/plan.service';
import { SocialService } from '../core/social.service';
import { Progress } from './progress';

const CHAVE = 'app-workout:mensagens-dispensadas:v1';
const sessao = (id: string, data = dataLocal()): Sessao => ({ id, data, fichaId: 'f', fichaNome: 'A', concluidaEm: Date.now(), registros: [] });

describe('Progress — mensagens de incentivo dispensáveis', () => {
  let fixture: ComponentFixture<Progress>;
  const el = () => fixture.nativeElement as HTMLElement;
  const textos = () => [...el().querySelectorAll('.insight__txt')].map((e) => e.textContent?.trim() ?? '');
  const xs = () => [...el().querySelectorAll('.insight__x')] as HTMLButtonElement[];

  function montar(historico: Sessao[], editavel = true): void {
    fixture = TestBed.createComponent(Progress);
    fixture.componentRef.setInput('historico', historico);
    fixture.componentRef.setInput('editavel', editavel);
    fixture.detectChanges();
  }

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: SocialService, useValue: { publicarMeta: () => undefined } }],
    });
  });

  it('cada mensagem tem um botão para dispensar', () => {
    montar([sessao('a')]);
    expect(textos().length).toBeGreaterThan(0);
    expect(xs().length).toBe(textos().length);
  });

  it('dispensar tira a mensagem e continua assim ao reabrir a tela', () => {
    montar([sessao('a')]);
    const antes = textos();
    const alvo = antes[0];
    xs()[0].click();
    fixture.detectChanges();
    expect(textos()).not.toContain(alvo);
    expect(textos().length).toBeLessThanOrEqual(1); // só uma mensagem por vez
    expect(JSON.parse(localStorage.getItem(CHAVE)!)).toContain(alvo);

    fixture.destroy();
    montar([sessao('a')]);
    expect(textos()).not.toContain(alvo);
  });

  const ontem = () => dataLocal(new Date(Date.now() - 86400000));

  it('mensagem nova (texto diferente) aparece mesmo com outras dispensadas', () => {
    montar([sessao('a')]);
    const antigos = textos();
    while (xs().length) {
      xs()[0].click();
      fixture.detectChanges();
    }
    expect(textos()).toEqual([]);

    // Mais um treino (hoje, para valer em qualquer dia da semana) muda os números da semana: a mensagem passa a ter outro texto.
    fixture.componentRef.setInput('historico', [sessao('a'), sessao('b')]);
    fixture.detectChanges();
    const novos = textos().filter((t) => !antigos.includes(t));
    expect(novos.length).toBeGreaterThan(0);
  });

  it('a dispensa é esquecida quando a mensagem deixa de existir: se voltar, aparece de novo', () => {
    montar([sessao('a')]);
    const alvo = textos().find((t) => t.startsWith('Treino de hoje feito'))!;
    xs()[textos().indexOf(alvo)].click();
    fixture.detectChanges();
    expect(JSON.parse(localStorage.getItem(CHAVE)!)).toEqual([alvo]);

    // Sem treino hoje, "Treino de hoje feito" deixa de existir e a dispensa é esquecida.
    fixture.componentRef.setInput('historico', [sessao('b', ontem())]);
    fixture.detectChanges();
    TestBed.tick();
    expect(JSON.parse(localStorage.getItem(CHAVE)!)).not.toContain(alvo);

    fixture.componentRef.setInput('historico', [sessao('a')]);
    fixture.detectChanges();
    expect(textos()).toContain(alvo);
  });

  it('nas estatísticas de um amigo não há botão de dispensar', () => {
    montar([sessao('a')], false);
    expect(textos().length).toBeGreaterThan(0);
    expect(xs().length).toBe(0);
  });
});

describe('Progress — mapa dos músculos', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: SocialService, useValue: { publicarMeta: () => undefined } }],
    });
  });

  for (const editavel of [true, false]) {
    it(`aparece ${editavel ? 'nas minhas estatísticas' : 'nas de um amigo ou colega'}`, () => {
      const fixture = TestBed.createComponent(Progress);
      fixture.componentRef.setInput('historico', [sessao('a')]);
      fixture.componentRef.setInput('editavel', editavel);
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).querySelector('app-mapa-muscular')).not.toBeNull();
    });
  }
});


describe('Progress — barras das últimas 8 semanas', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: SocialService, useValue: { publicarMeta: () => undefined } }],
    });
  });

  it('mostra 8 barras, a última como "agora", e a linha de meta', () => {
    const fixture = TestBed.createComponent(Progress);
    fixture.componentRef.setInput('historico', [sessao('a')]);
    fixture.componentRef.setInput('editavel', true);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.barras li').length).toBe(8);
    expect([...el.querySelectorAll('.datas li')].at(-1)?.textContent?.trim()).toBe('agora');
    expect(el.querySelector('.rotulo-meta')?.textContent).toContain('Meta');
    expect(el.querySelector('.barra.atual.andamento')).not.toBeNull(); // 1 treino, abaixo da meta: listrada
  });
});

describe('Progress — período das barras de treinos', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: SocialService, useValue: { publicarMeta: () => undefined } }],
    });
  });

  it('troca entre semanas, 6 meses e ano, e as setas voltam a janela', () => {
    const fixture = TestBed.createComponent(Progress);
    fixture.componentRef.setInput('historico', [sessao('a')]);
    fixture.componentRef.setInput('editavel', true);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const barras = () => el.querySelectorAll('.barras li').length;
    const clicar = (seletor: string, i = 0) => {
      (el.querySelectorAll(seletor)[i] as HTMLButtonElement).click();
      fixture.detectChanges();
    };
    const sem = el.querySelector('.sem')!;
    const botoes = () => sem.querySelectorAll('.periodos button');
    expect(barras()).toBe(8);
    (botoes()[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(barras()).toBe(6);
    (botoes()[2] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(barras()).toBe(12);
    const seguinte = sem.querySelectorAll('.seta')[1] as HTMLButtonElement;
    expect(seguinte.disabled).toBeTrue();
    clicar('.sem .seta', 0);
    expect(seguinte.disabled).toBeFalse();
    expect(sem.querySelector('.barra.atual')).toBeNull(); // janela passada: nada em andamento
  });
});

describe('Progress — organização da tela', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: SocialService, useValue: { publicarMeta: () => undefined } }],
    });
  });

  it('começa em "Esta semana", tem no máximo uma mensagem e agrupa os números em "Este mês"', () => {
    const fixture = TestBed.createComponent(Progress);
    fixture.componentRef.setInput('historico', [sessao('a')]);
    fixture.componentRef.setInput('editavel', true);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.pagina > :first-child h2')?.textContent).toContain('Esta semana');
    expect(el.querySelectorAll('.insight').length).toBeLessThanOrEqual(1);
    expect(el.querySelector('.secao')?.textContent).toContain('Este mês');
    expect(el.querySelectorAll('.numeros .num').length).toBeGreaterThanOrEqual(3);
  });
});
