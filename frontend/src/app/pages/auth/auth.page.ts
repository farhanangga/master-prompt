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
  busy = signal(false);
  private session = inject(Session);
  private router = inject(Router);
  async submit(email: string, password: string) {
    if (this.busy()) return;
    this.busy.set(true);
    const error = await this.session.signIn(email, password);
    this.busy.set(false);
    if (error) this.error.set(error);
    else this.router.navigateByUrl('/dashboard');
  }
  demo() { this.session.signInDemo(); this.router.navigateByUrl('/dashboard'); }
}
