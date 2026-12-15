import { TestBed } from '@angular/core/testing';
import { dataISO } from './stats';
import { MedidasService } from './medidas.service';
import { PesoGrafico } from './peso-grafico';
import { PesoService } from './peso.service';

describe('PesoGrafico — peso e massa muscular', () => {
  const hoje = dataISO(new Date());
  beforeEach(() => localStorage.clear());

  function montar(registros: unknown = null, somenteLeitura = false) {
    const f = TestBed.createComponent(PesoGrafico);
    f.componentRef.setInput('registros', registros);
    f.componentRef.setInput('somenteLeitura', somenteLeitura);
    f.detectChanges();
    return f;
  }
  const abas = (f: { nativeElement: HTMLElement }) => f.nativeElement.querySelectorAll('.escolha button');

  it('sem massa muscular registrada, não há abas', () => {
    TestBed.inject(PesoService).registros.set([{ data: hoje, kg: 80 }]);
    expect(abas(montar()).length).toBe(0);
  });

  it('com massa muscular registrada, aparece a aba e o gráfico troca de série', () => {
    TestBed.inject(PesoService).registros.set([{ data: hoje, kg: 80 }]);
    TestBed.inject(MedidasService).registros.set([{ data: hoje, musculo: 62.5, em: 1 }]);
    const f = montar();
    expect(abas(f).length).toBe(2);
    (abas(f)[1] as HTMLButtonElement).click();
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('.grande')?.textContent).toContain('62,5');
  });

  it('nos dados de outra pessoa, a aba não aparece', () => {
    TestBed.inject(MedidasService).registros.set([{ data: hoje, musculo: 62.5, em: 1 }]);
    expect(abas(montar([{ data: hoje, kg: 70 }], true)).length).toBe(0);
  });
});
