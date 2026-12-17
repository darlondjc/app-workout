import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FaixaExercicios } from './faixa-exercicios';

describe('FaixaExercicios', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));

  function montar(ids: string[]) {
    const f = TestBed.createComponent(FaixaExercicios);
    f.componentRef.setInput('ids', ids);
    f.detectChanges();
    return f;
  }

  it('é rolável com o dedo (overflow horizontal) e abre a lista ao tocar', () => {
    const f = montar(['a', 'b', 'c', 'd', 'e', 'f']);
    let abriu = 0;
    f.componentInstance.abrir.subscribe(() => abriu++);
    const faixa = (f.nativeElement as HTMLElement).querySelector('.faixa') as HTMLElement;
    expect(getComputedStyle(faixa).overflowX).toBe('auto');
    faixa.click();
    expect(abriu).toBe(1);
  });

  it('é acessível pelo teclado como botão', () => {
    const f = montar(['a']);
    const faixa = (f.nativeElement as HTMLElement).querySelector('.faixa') as HTMLElement;
    expect(faixa.getAttribute('role')).toBe('button');
    expect(faixa.tabIndex).toBe(0);
  });

  it('com poucos exercícios não duplica as fotos', () => {
    const f = montar(['a', 'b', 'c']);
    expect((f.nativeElement as HTMLElement).querySelectorAll('img').length).toBe(3);
  });
});
