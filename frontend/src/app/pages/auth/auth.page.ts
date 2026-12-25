import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Session } from '../../core/services/session.service';
import { Typed } from '../../shared/components/typed/typed.component';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [RouterLink, Typed],
  templateUrl: './auth.page.html',
})
export class AuthPage {
  error = signal('');
  private session = inject(Session);
  private router = inject(Router);
  async submit(email: string, password: string) {
    if (await this.session.signIn(email, password)) this.router.navigateByUrl('/dashboard');
    else this.error.set('Email or password is incorrect.');
  }
  demo() { this.session.signInDemo(); this.router.navigateByUrl('/dashboard'); }
}
