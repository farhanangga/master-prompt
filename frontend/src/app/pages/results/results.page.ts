import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PromptStore } from '../../core/services/prompt-store.service';
import { Session } from '../../core/services/session.service';
import { PromptCard } from '../../shared/components/prompt-card/prompt-card.component';
import { SearchBar } from '../../shared/components/search-bar/search-bar.component';
import { Infinite } from '../../shared/directives/infinite.directive';

@Component({
  selector: 'app-results',
  standalone: true,
  imports: [RouterLink, PromptCard, SearchBar, Infinite],
  templateUrl: './results.page.html',
})
export class ResultsPage {
  session = inject(Session);
  private store = inject(PromptStore);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  q = computed(() => this.params().get('q')?.trim() ?? '');
  tab = computed(() => this.params().get('tab') === 'accounts' ? 'accounts' : 'prompts');
  limit = signal(20);

  prompts = computed(() => {
    const q = this.q().toLowerCase();
    if (!q) return [];
    return this.store.all()
      .filter(p => `${p.title} ${p.description ?? ''} ${p.text} ${p.author}`.toLowerCase().includes(q))
      .sort((a, b) => b.id - a.id);
  });

  accounts = computed(() => {
    const q = this.q().toLowerCase();
    if (!q) return [];
    const map = new Map<string, { name: string; count: number; likes: number }>();
    for (const p of this.store.all()) {
      if (!p.author.toLowerCase().includes(q)) continue;
      const a = map.get(p.author) ?? { name: p.author, count: 0, likes: 0 };
      a.count++; a.likes += p.likes;
      map.set(p.author, a);
    }
    return [...map.values()].sort((a, b) => b.likes - a.likes);
  });

  show(tab: string) {
    this.router.navigate([], { relativeTo: this.route, queryParams: { tab }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  follow(name: string) {
    if (!this.session.loggedIn()) { this.router.navigateByUrl('/signin'); return; }
    this.session.follow(name);
  }
}
