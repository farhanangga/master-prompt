import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from '../../core/services/session.service';
import { PageBar } from '../../shared/components/page-bar/page-bar.component';

@Component({
  selector: 'app-email',
  standalone: true,
  imports: [RouterLink, PageBar],
  template: `
    <main class="settings">
      <app-page-bar heading="Email" fallback="/settings" />
      @if (session.email(); as email) {
        <section class="email-card">
          <p class="muted">Your email</p>
          <p class="address">{{ email }}</p>
          <span class="verified"><span aria-hidden="true">✓</span> Verified</span>
          <a class="btn ghost" routerLink="/settings/email/change">Change email</a>
        </section>
      } @else {
        <section class="email-card">
          <p class="address">No email on this account</p>
          <p class="muted">The demo account has no email or password. Create your own account to use this.</p>
        </section>
      }
    </main>
  `,
})
export class EmailPage {
  session = inject(Session);
}
