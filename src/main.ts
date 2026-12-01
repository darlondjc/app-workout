import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

/** Tira a abertura do index.html com um fade, depois que o app já está na tela. */
function esconderAbertura(): void {
  const el = document.getElementById('splash');
  if (!el) return;
  el.classList.add('saindo');
  setTimeout(() => el.remove(), 500);
}

// O iOS ignora `user-scalable=no`: a pinça é barrada pelos eventos de gesto do Safari.
for (const evento of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(evento, (e) => e.preventDefault());
}

// Trava em retrato onde o navegador permite (Android com o app instalado); nos demais, vale o aviso do CSS.
const orientacao = screen.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined;
orientacao?.lock?.('portrait')?.catch(() => undefined);

bootstrapApplication(App, appConfig)
  // Com a foto da abertura (conta lembrada), segura a tela um pouco mais para ela não piscar.
  .then(() => {
    const minimo = document.documentElement.hasAttribute('data-logado') ? 2000 : 250;
    requestAnimationFrame(() => setTimeout(esconderAbertura, Math.max(250, minimo - performance.now())));
  })
  .catch((err) => {
    console.error(err);
    esconderAbertura();
  });
