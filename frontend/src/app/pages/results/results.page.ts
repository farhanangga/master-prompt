import { Skeleton } from '../../shared/components/skeleton/skeleton.component';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CATEGORIES } from '../../core/data/prompt.data';
import { PromptStore } from '../../core/services/prompt-store.service';
import { Session } from '../../core/services/session.service';
import { PromptCard } from '../../shared/components/prompt-card/prompt-card.component';
import { SearchBar } from '../../shared/components/search-bar/search-bar.component';
import { Infinite } from '../../shared/directives/infinite.directive';

@Component({
  selector: 'app-results',
  standalone: true,
  imports: [Skeleton, RouterLink, PromptCard, SearchBar, Infinite],
  templateUrl: './results.page.html',
})
export class ResultsPage {
  session = inject(Session);
  private store = inject(PromptStore);
  loading = this.store.loading;
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  q = computed(() => this.params().get('q')?.trim() ?? '');
  tab = computed(() => this.params().get('tab') === 'accounts' ? 'accounts' : 'prompts');
  limit = signal(20);
  categories = [...CATEGORIES, 'Other'];
  category = computed(() => this.params().get('cat') ?? 'All');

  prompts = computed(() => {
    const q = this.q().toLowerCase();
    if (!q) return [];
    const cat = this.category();
    return this.store.all()
      .filter(p => cat === 'All' || p.category === cat)
      .filter(p => `${p.title} ${p.description ?? ''} ${p.text} ${p.author} ${p.tags?.join(' ') ?? ''}`.toLowerCase().includes(q))
      .sort((a, b) => b.id - a.id);
  });

  accounts = computed(() => {
    const q = this.q().toLowerCase();
    if (!q) return [];
    const map = new Map<string, { name: string; count: number; likes: number }>();
    for (const p of this.store.all()) {
      if (!p.author.toLowerCase().includes(q)) continue;
      const a = map.get(p.author) ?? { name: p.author, count: 0, likes: 0 };
      a.count++; a.likes += this.store.likes(p);
      map.set(p.author, a);
    }
    // akun terdaftar yang belum punya postingan juga bisa dicari
    const known = !this.session.live() ? Object.values(this.session.accounts()).map(a => a.user)
      : this.session.loggedIn() ? [this.session.user()] : [];
    for (const user of known) {
      const name = user.username.charAt(0).toUpperCase() + user.username.slice(1);
      const matches = `${user.username} ${user.name}`.toLowerCase().includes(q);
      if (matches && !map.has(name) && user.username !== 'raka') map.set(name, { name, count: 0, likes: 0 });
    }
    return [...map.values()].sort((a, b) => b.likes - a.likes);
  });

  show(tab: string) {
    this.router.navigate([], { relativeTo: this.route, queryParams: { tab }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  pick(cat: string) {
    this.limit.set(20);
    this.router.navigate([], { relativeTo: this.route, queryParams: { cat: cat === 'All' ? null : cat }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  follow(name: string) {
    if (!this.session.loggedIn()) { this.router.navigateByUrl('/signin'); return; }
    this.session.follow(name);
  }
}
