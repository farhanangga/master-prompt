import { Routes } from '@angular/router';
import { HomePage } from './pages/home/home.page';
import { SearchPage } from './pages/search/search.page';
import { AuthPage } from './pages/auth/auth.page';
import { AboutPage } from './pages/about/about.page';

export const routes: Routes = [
  { path: '', component: HomePage },
  { path: 'search', component: SearchPage },
  { path: 'about', component: AboutPage },
  { path: 'signin', component: AuthPage },
  { path: 'signup', component: AuthPage, data: { signup: true } },
  { path: '**', redirectTo: '' },
];
