import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Session } from '../../core/services/session.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './settings.page.html',
})
export class SettingsPage {
  version = '1.0.0';
  private session = inject(Session);
  private router = inject(Router);
  logout() { this.session.logout(); this.router.navigateByUrl('/'); }
}
