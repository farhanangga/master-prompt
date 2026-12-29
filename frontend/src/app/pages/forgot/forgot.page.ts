import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { passwordRules } from '../../core/data/password-rules';
import { Session } from '../../core/services/session.service';
import { Verification } from '../../core/services/verification.service';

@Component({
  selector: 'app-forgot',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './forgot.page.html',
})
export class ForgotPage {
  private session = inject(Session);
  private router = inject(Router);
  mail = inject(Verification);

  titles = ['Forgot password', 'Enter the code', 'Create a new password'];
  step = signal(0);
  email = signal('');
  code = signal('');
  password = signal('');
  confirm = signal('');
  show = signal(false);
  busy = signal(false);
  error = signal('');

  private address = computed(() => this.email().trim().toLowerCase());
  rules = computed(() => passwordRules(this.password(), ''));
  canContinue = computed(() => [
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(this.address()),
    this.code().length === 6,
    this.rules().every(r => r.ok) && this.password() === this.confirm(),
  ][this.step()]);

  constructor() { this.mail.reset(); }

  setCode(input: HTMLInputElement) {
    input.value = input.value.replace(/\D/g, '').slice(0, 6);
    this.code.set(input.value);
    this.error.set('');
  }
  changeEmail() { this.error.set(''); this.code.set(''); this.step.set(0); }
  resend() { this.code.set(''); this.error.set(''); this.mail.send(this.address(), 'reset').then(e => this.error.set(e)); }

  async next(e: Event) {
    e.preventDefault();
    if (!this.canContinue() || this.busy()) return;
    this.error.set('');
    if (this.step() === 1) { this.step.set(2); return; } // kode diperiksa server saat disimpan
    this.busy.set(true);
    const error = this.step() === 0
      ? await this.mail.send(this.address(), 'reset')
      : await this.session.resetPassword(this.address(), this.password(), this.code());
    this.busy.set(false);
    if (error) {
      if (this.step() === 2 && error.includes('code')) { this.code.set(''); this.step.set(1); }
      this.error.set(error);
      return;
    }
    if (this.step() === 0) { this.step.set(1); return; }
    this.mail.reset();
    this.router.navigateByUrl('/dashboard', { replaceUrl: true });
  }
}
