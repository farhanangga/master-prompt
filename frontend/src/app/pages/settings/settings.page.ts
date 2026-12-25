import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Session } from '../../core/services/session.service';
import { PromptStore } from '../../core/services/prompt-store.service';
import { Theme } from '../../core/services/theme.service';
import { PageBar } from '../../shared/components/page-bar/page-bar.component';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [RouterLink, PageBar],
  templateUrl: './settings.page.html',
})
export class SettingsPage {
  version = '1.0.0';
  store = inject(PromptStore);
  theme = inject(Theme);
  private session = inject(Session);
  private router = inject(Router);
  logout() { this.session.logout(); this.router.navigateByUrl('/'); }
}
