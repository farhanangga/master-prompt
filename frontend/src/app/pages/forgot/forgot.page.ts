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
  rules = computed(() => passwordRules(this.password(), this.session.accounts()[this.session.idByEmail(this.address()) ?? '']?.user.username ?? ''));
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
  resend() { this.code.set(''); this.error.set(''); this.mail.send(this.address()); }

  async next(e: Event) {
    e.preventDefault();
    if (!this.canContinue() || this.busy()) return;
    this.error.set('');
    if (this.step() === 0) {
      // dengan backend, tampilkan pesan yang sama untuk email terdaftar maupun tidak
      if (!this.session.emailTaken(this.address())) { this.error.set('No account uses this email.'); return; }
      this.mail.send(this.address());
      this.step.set(1);
    } else if (this.step() === 1) {
      const wrong = this.mail.check(this.address(), this.code());
      if (wrong) { this.error.set(wrong); return; }
      this.mail.reset(); // kode hanya bisa dipakai sekali
      this.step.set(2);
    } else {
      this.busy.set(true);
      const ok = await this.session.resetPassword(this.address(), this.password());
      this.busy.set(false);
      if (!ok) { this.error.set('Your password could not be saved. Browser storage may be full.'); return; }
      this.router.navigateByUrl('/dashboard', { replaceUrl: true });
    }
  }
}
