import { Component, inject } from '@angular/core';
import { Session } from '../../core/services/session.service';
import { Theme } from '../../core/services/theme.service';
import { PageBar } from '../../shared/components/page-bar/page-bar.component';

@Component({
  selector: 'app-appearance',
  standalone: true,
  imports: [PageBar],
  template: `
    <main class="settings">
      <app-page-bar heading="Dark mode" fallback="/settings" />
      <fieldset class="themes">
        <legend>Choose how Master Prompt looks</legend>
        @for (o of options; track o.label) {
          <label>
            <span class="preview" [class.night]="o.dark" aria-hidden="true"><i></i><i></i><i></i></span>
            <span class="choice">
              <input type="radio" name="theme" [checked]="theme.dark() === o.dark" (change)="theme.set(o.dark)">
              {{ o.label }}
            </span>
          </label>
        }
      </fieldset>
      <p class="muted">Saved for {{ session.account() === 'demo' ? 'this account' : session.account() }} on this browser. Pages shown before you sign in always stay light.</p>
    </main>
  `,
})
export class AppearancePage {
  theme = inject(Theme);
  session = inject(Session);
  options = [{ label: 'Light', dark: false }, { label: 'Dark', dark: true }];
}
