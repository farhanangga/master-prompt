import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink],
  template: `
    <header class="nav">
      <a routerLink="/" class="logo">Master Prompt</a>
      <nav>
        <button class="btn ghost">Sign in</button>
        <button class="btn">Sign up</button>
      </nav>
    </header>
    <router-outlet />
    <footer class="footer">
      <div>
        <b>Master Prompt</b>
        <p>Kumpulan prompt yang sedang trend.</p>
      </div>
      <nav>
        <a routerLink="/">Beranda</a>
        <a routerLink="/search">Cari prompt</a>
      </nav>
      <small>© 2026 Master Prompt</small>
    </footer>
  `,
})
export class Root {}
