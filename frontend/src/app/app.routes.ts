import { Routes } from '@angular/router';
import { HomePage } from './pages/home/home.page';
import { SearchPage } from './pages/search/search.page';
import { ForgotPage } from './pages/forgot/forgot.page';
import { SignupPage } from './pages/signup/signup.page';
import { AuthPage } from './pages/auth/auth.page';
import { ResultsPage } from './pages/results/results.page';
import { AboutPage } from './pages/about/about.page';

import { authGuard, guestGuard } from './core/guards/auth.guard';
import { DashboardPage } from './pages/dashboard/dashboard.page';
import { ProfilePage } from './pages/profile/profile.page';
import { SettingsPage } from './pages/settings/settings.page';
import { EditProfilePage } from './pages/settings/edit-profile.page';

import { CreatePage } from './pages/create/create.page';
import { ArchivePage } from './pages/settings/archive.page';
import { PostPage } from './pages/post/post.page';
import { EmailPage } from './pages/settings/email.page';
import { ChangeEmailPage } from './pages/settings/change-email.page';
import { ChangePasswordPage } from './pages/settings/change-password.page';
import { AppearancePage } from './pages/settings/appearance.page';

export const routes: Routes = [
  { path: '', component: HomePage, canActivate: [guestGuard] },
  { path: 'dashboard', component: DashboardPage, canActivate: [authGuard] },
  { path: 'dashboard/:author/:id', component: PostPage },
  { path: 'create', component: CreatePage, canActivate: [authGuard] },
  { path: 'edit/:id', component: CreatePage, canActivate: [authGuard] },
  { path: 'settings/archive', component: ArchivePage, canActivate: [authGuard] },
  { path: 'profile', component: ProfilePage, canActivate: [authGuard] },
  { path: 'settings', component: SettingsPage, canActivate: [authGuard] },
  { path: 'settings/profile', component: EditProfilePage, canActivate: [authGuard] },
  { path: 'settings/email', component: EmailPage, canActivate: [authGuard] },
  { path: 'settings/email/change', component: ChangeEmailPage, canActivate: [authGuard] },
  { path: 'settings/password', component: ChangePasswordPage, canActivate: [authGuard] },
  { path: 'settings/appearance', component: AppearancePage, canActivate: [authGuard] },
  { path: 'search', component: SearchPage },
  { path: 'results', component: ResultsPage },
  { path: 'about', component: AboutPage },
  { path: 'signin', component: AuthPage, canActivate: [guestGuard] },
  { path: 'forgot-password', component: ForgotPage, canActivate: [guestGuard] },
  { path: 'signup', component: SignupPage, canActivate: [guestGuard] },
  // harus setelah semua halaman lain: (domain)/username
  { path: ':username', component: ProfilePage },
  { path: '**', redirectTo: '' },
];
