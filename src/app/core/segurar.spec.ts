import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Segurar, TEMPO_SEGURAR } from './segurar';
import { ToastService } from './toast.service';

@Component({
  imports: [Segurar],
  template: `<button type="button" [appSegurar]="ligado()" (segurado)="vezes = vezes + 1">Concluir</button>`,
})
class Alvo {
  readonly ligado = signal(true);
  vezes = 0;
}

describe('Segurar', () => {
  beforeEach(() => jasmine.clock().install());
  afterEach(() => jasmine.clock().uninstall());

  function montar() {
    const f = TestBed.createComponent(Alvo);
    f.detectChanges();
    const b = (f.nativeElement as HTMLElement).querySelector('button')!;
    const ponteiro = (tipo: string, x = 0) => b.dispatchEvent(new PointerEvent(tipo, { button: 0, clientX: x }));
    const clique = (detail: number) => b.dispatchEvent(new MouseEvent('click', { detail }));
    return { f, alvo: f.componentInstance, b, ponteiro, clique };
  }

  it('só age depois de segurar, uma vez, mesmo com o clique do fim', () => {
    const { alvo, ponteiro, clique } = montar();
    ponteiro('pointerdown');
    jasmine.clock().tick(TEMPO_SEGURAR);
    ponteiro('pointerup');
    clique(1);
    expect(alvo.vezes).toBe(1);
  });

  it('toque curto não age e explica o gesto', () => {
    const { alvo, ponteiro, clique } = montar();
    const aviso = spyOn(TestBed.inject(ToastService), 'informar');
    ponteiro('pointerdown');
    jasmine.clock().tick(100);
    ponteiro('pointerup');
    clique(1);
    jasmine.clock().tick(TEMPO_SEGURAR);
    expect(alvo.vezes).toBe(0);
    expect(aviso).toHaveBeenCalled();
  });

  it('enquanto segura, leva o rótulo de andamento', () => {
    const { f, b, ponteiro } = montar();
    ponteiro('pointerdown');
    f.detectChanges();
    expect(b.classList).toContain('segurando');
    expect(b.getAttribute('data-segurando')).toBe('Confirmando…');
    ponteiro('pointercancel');
    expect(b.classList).not.toContain('segurando');
  });

  it('arrastar o dedo cancela', () => {
    const { alvo, ponteiro } = montar();
    ponteiro('pointerdown');
    ponteiro('pointermove', 40);
    jasmine.clock().tick(TEMPO_SEGURAR);
    expect(alvo.vezes).toBe(0);
  });

  it('teclado age direto; desligado, o toque comum também', () => {
    const { f, alvo, clique } = montar();
    clique(0);
    alvo.ligado.set(false);
    f.detectChanges();
    clique(1);
    expect(alvo.vezes).toBe(2);
  });
});
