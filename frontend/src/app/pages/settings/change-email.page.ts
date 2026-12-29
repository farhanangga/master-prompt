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
  resend() { this.code.set(''); this.error.set(''); this.mail.send(this.address(), 'change_email').then(e => this.error.set(e)); }

  async next(e: Event) {
    e.preventDefault();
    if (!this.canContinue() || this.busy()) return;
    this.error.set('');
    if (this.step() === 0) {
      this.step.set(1); // password diperiksa server pada langkah terakhir
    } else if (this.step() === 1) {
      if (this.address() === this.session.email()) { this.error.set('This is already your email.'); return; }
      this.busy.set(true);
      const error = await this.mail.send(this.address(), 'change_email');
      this.busy.set(false);
      if (error) this.error.set(error);
      else this.step.set(2);
    } else {
      this.busy.set(true);
      const { status, error } = await this.session.changeEmail(this.address(), this.password(), this.code());
      this.busy.set(false);
      if (error) {
        if (status === 403) { this.password.set(''); this.code.set(''); this.step.set(0); }
        this.error.set(error);
        return;
      }
      this.mail.reset();
      this.toast.show('Email updated');
      // kembali ke halaman Email tanpa menambah riwayat
      if (history.state?.navigationId > 1) this.location.back();
      else this.router.navigateByUrl('/settings/email', { replaceUrl: true });
    }
  }
}
