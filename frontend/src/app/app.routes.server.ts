import { RenderMode, ServerRoute } from '@angular/ssr';

// halaman yang bergantung pada status login dirender di browser
const CLIENT = ['', 'signin', 'signup', 'dashboard', 'dashboard/:author/:id', 'create', 'search', 'results', 'profile', 'settings', 'settings/profile', 'settings/archive', 'edit/:id', ':username'];

export const serverRoutes: ServerRoute[] = [
  ...CLIENT.map((path): ServerRoute => ({ path, renderMode: RenderMode.Client })),
  { path: '**', renderMode: RenderMode.Prerender },
];
