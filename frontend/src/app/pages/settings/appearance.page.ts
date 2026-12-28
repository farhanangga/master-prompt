import { Component, inject } from '@angular/core';
import { Session } from '../../core/services/session.service';
import { Theme, ThemeMode } from '../../core/services/theme.service';
import { PageBar } from '../../shared/components/page-bar/page-bar.component';

@Component({
  selector: 'app-appearance',
  standalone: true,
  imports: [PageBar],
  template: `
    <main class="settings">
      <app-page-bar heading="Dark mode" fallback="/settings" />
      <fieldset class="themes">
        <legend>Choose how Prompt Master looks</legend>
        @for (o of options; track o.label) {
          <label>
            <span class="preview" [class.night]="o.value === 'dark'" [class.auto]="o.value === 'system'" aria-hidden="true"><i></i><i></i><i></i></span>
            <span class="choice">
              <input type="radio" name="theme" [checked]="theme.mode() === o.value" (change)="theme.set(o.value)">
              {{ o.label }}
            </span>
          </label>
        }
      </fieldset>
      <p class="muted">Saved for {{ session.email() || 'this account' }} on this browser. System follows your browser theme, as do pages shown before you sign in.</p>
    </main>
  `,
})
export class AppearancePage {
  theme = inject(Theme);
  session = inject(Session);
  options: { label: string; value: ThemeMode }[] = [
    { label: 'System', value: 'system' }, { label: 'Light', value: 'light' }, { label: 'Dark', value: 'dark' },
  ];
}
