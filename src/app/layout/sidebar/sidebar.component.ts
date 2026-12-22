import { Component, HostListener, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Session } from '../../core/services/session.service';
import { Avatar } from '../../shared/components/avatar/avatar.component';
import { Icon } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, Icon, Avatar],
  templateUrl: './sidebar.component.html',
  host: { '[class.mini]': 'mini()', '[class.open]': 'open()' },
})
export class SidebarComponent {
  session = inject(Session);
  open = signal(false);
  mini = signal(this.read());
  links = [
    { label: 'Home', icon: 'home', path: '/dashboard', query: {} },
    { label: 'Trending', icon: 'trend', path: '/search', query: { sort: 'likes' } },
    { label: 'Explore', icon: 'compass', path: '/search', query: {} },
    { label: 'About', icon: 'info', path: '/about', query: {} },
    { label: 'Settings', icon: 'settings', path: '/settings', query: {} },
  ];
  exact = { paths: 'exact', queryParams: 'exact', matrixParams: 'ignored', fragment: 'ignored' } as const;
  private read() { try { return localStorage.getItem('mp-mini') === '1'; } catch { return false; } }
  shrink() {
    this.mini.update(v => !v);
    try { localStorage.setItem('mp-mini', this.mini() ? '1' : '0'); } catch { /* abaikan */ }
  }
  @HostListener('document:keydown.escape') close() { this.open.set(false); }
}
