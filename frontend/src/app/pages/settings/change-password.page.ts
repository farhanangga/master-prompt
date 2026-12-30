import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { passwordRules } from '../../core/data/password-rules';
import { Session } from '../../core/services/session.service';
import { Toast } from '../../core/services/toast.service';
import { PageBar } from '../../shared/components/page-bar/page-bar.component';

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [PageBar],
  template: `
    <main class="settings change-email">
      <app-page-bar heading="Change password" fallback="/settings" />
      @if (session.email()) {
        <form (submit)="save($event)" novalidate>
          <input class="sr" type="text" autocomplete="username" tabindex="-1" aria-hidden="true" readonly [value]="session.email()">
          <label>Current password<input autocomplete="current-password" [type]="type()" [value]="current()" (input)="current.set($any($event.target).value); error.set('')"></label>
          <label>New password<input autocomplete="new-password" [type]="type()" [value]="password()" (input)="password.set($any($event.target).value); error.set('')"></label>
          <ul class="rules">
            @for (r of rules(); track r.text) { <li [class.good]="r.ok"><span aria-hidden="true">{{ r.ok ? '✓' : '○' }}</span>{{ r.text }}<span class="sr">{{ r.ok ? ', done' : ', not yet' }}</span></li> }
          </ul>
          <label>Confirm new password<input autocomplete="new-password" [type]="type()" [value]="confirm()" (input)="confirm.set($any($event.target).value)"></label>
          @if (confirm() && confirm() !== password()) { <p class="error">Passwords do not match</p> }
          <label class="check"><input type="checkbox" [checked]="show()" (change)="show.set(!show())">Show password</label>
          <p class="muted">Changing your password signs you out on your other devices.</p>
          <p class="error" role="alert">{{ error() }}</p>
          <button class="btn big" [class.loading]="busy()" [disabled]="!canSave() || busy()">{{ busy() ? 'Saving…' : 'Change password' }}</button>
        </form>
      } @else {
        <p class="muted">The demo account has no password. Create your own account to use this.</p>
      }
    </main>
  `,
})
export class ChangePasswordPage {
  session = inject(Session);
  private router = inject(Router);
  private toast = inject(Toast);

  current = signal('');
  password = signal('');
  confirm = signal('');
  show = signal(false);
  busy = signal(false);
  error = signal('');
  type = computed(() => this.show() ? 'text' : 'password');
  rules = computed(() => passwordRules(this.password(), this.session.user().username));
  canSave = computed(() => !!this.current() && this.rules().every(r => r.ok) && this.password() === this.confirm());

  async save(e: Event) {
    e.preventDefault();
    if (!this.canSave() || this.busy()) return;
    this.busy.set(true);
    const error = await this.session.changePassword(this.current(), this.password());
    this.busy.set(false);
    if (error) { this.error.set(error); return; }
    this.toast.show('Password changed');
    this.router.navigateByUrl('/settings', { replaceUrl: true });
  }
}
