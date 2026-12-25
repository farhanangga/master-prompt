import { Location } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Session } from '../../core/services/session.service';
import { Toast } from '../../core/services/toast.service';
import { Verification } from '../../core/services/verification.service';
import { PageBar } from '../../shared/components/page-bar/page-bar.component';

@Component({
  selector: 'app-change-email',
  standalone: true,
  imports: [PageBar],
  templateUrl: './change-email.page.html',
})
export class ChangeEmailPage {
  private session = inject(Session);
  private router = inject(Router);
  private location = inject(Location);
  private toast = inject(Toast);
  mail = inject(Verification);

  titles = ['Enter your password', 'Enter your new email', 'Enter the code'];
  step = signal(0);
  password = signal('');
  email = signal('');
  code = signal('');
  busy = signal(false);
  error = signal('');

  private address = computed(() => this.email().trim().toLowerCase());
  canContinue = computed(() => [
    !!this.password(),
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(this.address()),
    this.code().length === 6,
  ][this.step()]);

  constructor() {
    this.mail.reset();
    // akun demo tidak punya email yang bisa diganti
    if (!this.session.email()) this.router.navigateByUrl('/settings/email', { replaceUrl: true });
  }

  setCode(input: HTMLInputElement) {
    input.value = input.value.replace(/\D/g, '').slice(0, 6);
    this.code.set(input.value);
    this.error.set('');
  }
  changeAddress() { this.error.set(''); this.code.set(''); this.step.set(1); }
  resend() { this.code.set(''); this.error.set(''); this.mail.send(this.address()); }

  async next(e: Event) {
    e.preventDefault();
    if (!this.canContinue() || this.busy()) return;
    this.error.set('');
    if (this.step() === 0) {
      this.busy.set(true);
      const ok = await this.session.checkPassword(this.password());
      this.busy.set(false);
      if (!ok) { this.error.set('That password is not correct.'); return; }
      this.password.set('');
      this.step.set(1);
    } else if (this.step() === 1) {
      if (this.address() === this.session.email()) { this.error.set('This is already your email.'); return; }
      if (this.session.emailTaken(this.address())) { this.error.set('This email is used by another account.'); return; }
      this.mail.send(this.address());
      this.step.set(2);
    } else {
      const wrong = this.mail.check(this.address(), this.code());
      if (wrong) { this.error.set(wrong); return; }
      if (!this.session.changeEmail(this.address())) { this.error.set('Your email could not be changed. Try another address.'); return; }
      this.mail.reset();
      this.toast.show('Email updated');
      // kembali ke halaman Email tanpa menambah riwayat
      if (history.state?.navigationId > 1) this.location.back();
      else this.router.navigateByUrl('/settings/email', { replaceUrl: true });
    }
  }
}
