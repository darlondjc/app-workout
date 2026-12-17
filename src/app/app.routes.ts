import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { logado } from './core/auth.guard';
import { semVinculo } from './core/papeis.guard';

/** Desempenho (antes Stats) e Ajustes já foram abas do Perfil; os links antigos (`/perfil?aba=stats`) levam às páginas próprias. */
export const semAbas: CanActivateFn = (rota) => {
  const aba = rota.queryParamMap.get('aba');
  if (aba === 'stats') return inject(Router).parseUrl('/desempenho');
  return aba === 'ajustes' ? inject(Router).parseUrl('/ajustes') : true;
};

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [logado],
    title: 'Início · App Workout',
    loadComponent: () => import('./pages/home').then((m) => m.Home),
  },
  {
    path: 'biblioteca',
    canActivate: [logado],
    title: 'Biblioteca · App Workout',
    loadComponent: () => import('./pages/library').then((m) => m.Library),
  },
  {
    path: 'exercicio/:id',
    canActivate: [logado],
    title: 'Exercício · App Workout',
    loadComponent: () => import('./pages/exercise-detail').then((m) => m.ExerciseDetail),
  },
  {
    path: 'fichas',
    canActivate: [logado],
    title: 'Fichas · App Workout',
    loadComponent: () => import('./pages/plans').then((m) => m.Plans),
  },
  {
    path: 'fichas/nova',
    canActivate: [logado, semVinculo],
    title: 'Nova ficha · App Workout',
    loadComponent: () => import('./pages/new-plan').then((m) => m.NewPlan),
  },
  {
    path: 'fichas/importar',
    canActivate: [logado, semVinculo],
    title: 'Importar ficha · App Workout',
    loadComponent: () => import('./pages/import-plan').then((m) => m.ImportPlan),
  },
  {
    path: 'fichas/treino-novo',
    canActivate: [logado, semVinculo],
    title: 'Adicionar treino · App Workout',
    loadComponent: () => import('./pages/new-workout').then((m) => m.NewWorkout),
  },
  {
    path: 'fichas/arquivadas',
    canActivate: [logado],
    title: 'Fichas arquivadas · App Workout',
    loadComponent: () => import('./pages/archived-plans').then((m) => m.ArchivedPlans),
  },
  {
    path: 'fichas/sugestao',
    canActivate: [logado, semVinculo],
    title: 'Sugerir ficha · App Workout',
    loadComponent: () => import('./pages/suggest').then((m) => m.Suggest),
  },
  {
    path: 'fichas/personalizada',
    canActivate: [logado, semVinculo],
    title: 'Ficha personalizada · App Workout',
    loadComponent: () => import('./pages/custom-plan').then((m) => m.CustomPlan),
  },
  {
    path: 'treino-do-dia',
    canActivate: [logado],
    title: 'Treino do dia · App Workout',
    loadComponent: () => import('./pages/daily-workout').then((m) => m.DailyWorkout),
  },
  {
    path: 'ficha/:id',
    canActivate: [logado],
    title: 'Montar ficha · App Workout',
    loadComponent: () => import('./pages/plan-editor').then((m) => m.PlanEditor),
  },
  {
    path: 'treino/:id',
    canActivate: [logado],
    title: 'Treino · App Workout',
    loadComponent: () => import('./pages/workout').then((m) => m.Workout),
  },
  {
    path: 'social',
    canActivate: [logado],
    title: 'Grupos · App Workout',
    loadComponent: () => import('./pages/social').then((m) => m.Social),
  },
  {
    path: 'grupo/:id',
    canActivate: [logado],
    title: 'Grupo · App Workout',
    loadComponent: () => import('./pages/group').then((m) => m.Group),
  },
  {
    path: 'grupo/:id/convidar',
    canActivate: [logado],
    title: 'Convidar · App Workout',
    loadComponent: () => import('./pages/group-invite').then((m) => m.GroupInvite),
  },
  {
    path: 'ficha-compartilhada',
    canActivate: [logado],
    title: 'Ficha compartilhada · App Workout',
    loadComponent: () => import('./pages/ficha-compartilhada').then((m) => m.FichaCompartilhada),
  },
  {
    path: 'convite/:codigo',
    canActivate: [logado],
    title: 'Convite · App Workout',
    loadComponent: () => import('./pages/join').then((m) => m.Join),
  },
  {
    path: 'membro/:uid',
    canActivate: [logado],
    title: 'Estatísticas · App Workout',
    loadComponent: () => import('./pages/member-stats').then((m) => m.MemberStats),
  },
  {
    path: 'amigos',
    canActivate: [logado],
    title: 'Amigos mais chegados · App Workout',
    loadComponent: () => import('./pages/friends').then((m) => m.Friends),
  },
  {
    path: 'amigo/:codigo',
    canActivate: [logado],
    title: 'Amigo · App Workout',
    loadComponent: () => import('./pages/friend-join').then((m) => m.FriendJoin),
  },
  { path: 'progresso', redirectTo: 'desempenho' },
  { path: 'estatisticas', redirectTo: 'desempenho' },
  { path: 'stats', redirectTo: 'desempenho' },
  {
    path: 'perfil',
    canActivate: [semAbas, logado],
    title: 'Perfil · App Workout',
    data: { aba: 'dados' },
    loadComponent: () => import('./pages/settings').then((m) => m.Settings),
  },
  {
    path: 'desempenho',
    canActivate: [logado],
    title: 'Desempenho · App Workout',
    data: { aba: 'desempenho' },
    loadComponent: () => import('./pages/settings').then((m) => m.Settings),
  },
  {
    path: 'medidas',
    canActivate: [logado],
    title: 'Medidas · App Workout',
    data: { aba: 'medidas' },
    loadComponent: () => import('./pages/settings').then((m) => m.Settings),
  },
  {
    path: 'assistente',
    canActivate: [logado],
    title: 'Assistente · App Workout',
    loadComponent: () => import('./pages/assistente').then((m) => m.Assistente),
  },
  {
    path: 'ajustes',
    canActivate: [logado],
    title: 'Ajustes · App Workout',
    data: { aba: 'ajustes' },
    loadComponent: () => import('./pages/settings').then((m) => m.Settings),
  },
  {
    path: 'entrar',
    title: 'Entrar · App Workout',
    loadComponent: () => import('./pages/login').then((m) => m.Login),
  },
  {
    path: 'privacidade',
    title: 'Política de Privacidade · App Workout',
    data: { tipo: 'privacidade' },
    loadComponent: () => import('./pages/legal').then((m) => m.Legal),
  },
  {
    path: 'termos',
    title: 'Termos de Uso · App Workout',
    data: { tipo: 'termos' },
    loadComponent: () => import('./pages/legal').then((m) => m.Legal),
  },
  { path: '**', redirectTo: '' },
];
