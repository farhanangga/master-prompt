import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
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
    if (this.session.usernameTaken(u)) return { ok: false, text: `@${u} is already taken` };
    return { ok: true, text: `@${u} is available` };
  });
  rules = computed(() => {
    const p = this.password(), u = this.username();
    return [
      { text: 'At least 8 characters', ok: p.length >= 8 },
      { text: 'Uppercase and lowercase letters', ok: /[a-z]/.test(p) && /[A-Z]/.test(p) },
      { text: 'At least one number', ok: /\d/.test(p) },
      { text: 'At least one symbol, such as ! @ #', ok: /[^A-Za-z0-9\s]/.test(p) },
      { text: 'Does not contain your username', ok: !!p && (!u || !p.toLowerCase().includes(u)) },
    ];
  });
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
    if (this.step() === 2) {
      if (this.session.emailTaken(email)) { this.error.set('This email already has an account. Sign in instead.'); return; }
      this.mail.send(email);
    }
    if (this.step() < 3) { this.step.update(s => s + 1); return; }

    const wrong = this.mail.check(email, this.code());
    if (wrong) { this.error.set(wrong); return; }
    this.busy.set(true);
    const ok = await this.session.register({ email, password: this.password(), name: this.name().trim(), username: this.username() });
    this.busy.set(false);
    if (!ok) { this.error.set('Your account could not be created. The username may be taken, or browser storage is full.'); return; }
    this.mail.reset();
    this.router.navigateByUrl('/dashboard', { replaceUrl: true });
  }
  resend() {
    this.code.set('');
    this.error.set('');
    this.mail.send(this.email().trim().toLowerCase());
  }
}
