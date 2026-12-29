import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { passwordRules } from '../../core/data/password-rules';
import { RESERVED } from '../../core/data/users';
import { api } from '../../core/services/api';
import { Session } from '../../core/services/session.service';
import { Verification } from '../../core/services/verification.service';

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './signup.page.html',
})
export class SignupPage {
  private session = inject(Session);
  private router = inject(Router);
  mail = inject(Verification);

  titles = ['Create your account', 'Set a password', 'Add your email', 'Enter the code'];
  step = signal(0);
  name = signal('');
  username = signal('');
  password = signal('');
  confirm = signal('');
  email = signal('');
  code = signal('');
  show = signal(false);
  busy = signal(false);
  error = signal('');

  usernameState = computed(() => {
    const u = this.username();
    if (!u) return { ok: false, text: '3 to 20 characters: lowercase letters, numbers and _' };
    if (!/^[a-z0-9_]{3,20}$/.test(u)) return { ok: false, text: 'Use 3 to 20 lowercase letters, numbers or _' };
    if (RESERVED.includes(u) || u === 'raka') return { ok: false, text: `@${u} is already taken` };
    return { ok: true, text: `@${u} will be checked when you continue` };
  });
  rules = computed(() => passwordRules(this.password(), this.username()));
  emailOk = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(this.email().trim()));
  canContinue = computed(() => [
    !!this.name().trim() && this.usernameState().ok,
    this.rules().every(r => r.ok) && this.password() === this.confirm(),
    this.emailOk(),
    this.code().length === 6,
  ][this.step()]);

  constructor() { this.mail.reset(); }

  setUsername(input: HTMLInputElement) {
    input.value = input.value.toLowerCase().replace(/\s/g, '');
    this.username.set(input.value);
  }
  setCode(input: HTMLInputElement) {
    input.value = input.value.replace(/\D/g, '').slice(0, 6);
    this.code.set(input.value);
    this.error.set('');
  }
  back() { this.error.set(''); this.code.set(''); this.step.update(s => s - 1); }

  async next(e: Event) {
    e.preventDefault();
    if (!this.canContinue() || this.busy()) return;
    this.error.set('');
    const email = this.email().trim().toLowerCase();
    this.busy.set(true);
    let error = '';
    if (this.step() === 0) {
      const found = await api('/users/' + this.username());
      if (found.status === 200) error = 'This username is already taken.';
      else if (found.status !== 404) error = found.error;
    } else if (this.step() === 2) {
      error = await this.mail.send(email, 'signup');
    } else if (this.step() === 3) {
      error = await this.session.register({ email, password: this.password(), name: this.name().trim(), username: this.username(), code: this.code() });
    }
    this.busy.set(false);
    if (error) { this.error.set(error); return; }
    if (this.step() < 3) { this.step.update(s => s + 1); return; }
    this.mail.reset();
    this.router.navigateByUrl('/dashboard', { replaceUrl: true });
  }
  resend() {
    this.code.set('');
    this.error.set('');
    this.mail.send(this.email().trim().toLowerCase(), 'signup').then(e => this.error.set(e));
  }
}
