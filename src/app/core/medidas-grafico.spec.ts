import { TestBed } from '@angular/core/testing';
import { MedidasGrafico } from './medidas-grafico';
import { MedidasService } from './medidas.service';

describe('MedidasGrafico — registro em folha', () => {
  beforeEach(() => localStorage.clear());

  it('sem registros, o botão abre a folha, que fecha ao salvar', () => {
    const f = TestBed.createComponent(MedidasGrafico);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('[aria-haspopup="dialog"]')!.click();
    f.detectChanges();
    const campo = el.querySelector<HTMLInputElement>('app-dialogo input[type="text"]')!;
    campo.value = '18,5';
    campo.dispatchEvent(new Event('input'));
    el.querySelector<HTMLButtonElement>('app-dialogo button[type="submit"]')!.click();
    f.detectChanges();
    expect(TestBed.inject(MedidasService).registros()[0]?.gordura).toBe(18.5);
    expect(el.querySelector('app-dialogo')).toBeNull();
    expect(el.querySelector('.grande')?.textContent).toContain('18,5');
  });
});
