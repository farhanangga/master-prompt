import { Skeleton } from '../../shared/components/skeleton/skeleton.component';
import { Component, inject, computed, signal, untracked } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CATEGORIES } from '../../core/data/prompt.data';
import { PromptCard } from '../../shared/components/prompt-card/prompt-card.component';
import { SearchBar } from '../../shared/components/search-bar/search-bar.component';
import { Appear } from '../../shared/directives/appear.directive';

import { Infinite } from '../../shared/directives/infinite.directive';

import { Icon } from '../../shared/components/icon/icon.component';
import { Session } from '../../core/services/session.service';

import { PromptStore } from '../../core/services/prompt-store.service';

@Component({
  selector: 'app-search',
  standalone: true,
  imports: [Skeleton, Infinite, RouterLink, PromptCard, Appear, SearchBar, Icon],
  templateUrl: './search.page.html',
})
export class SearchPage {
  private store = inject(PromptStore);
  loading = this.store.loading;
  categories = [...CATEGORIES, 'Other'];
  category = signal('All');
  limit = signal(20);
  order = signal('new');
  session = inject(Session);
  private route = inject(ActivatedRoute);

  constructor() {
    this.route.queryParamMap.subscribe(q => {
      this.pick(q.get('cat') ?? 'All');
      this.order.set(q.get('sort') ?? 'new');
    });
  }
  results = computed(() => {
    return this.store.all().filter(p =>
      this.category() === 'All' || p.category === this.category())
      .sort((a, b) => this.order() === 'likes' ? untracked(() => this.store.likes(b) - this.store.likes(a))
        : this.order() === 'views' ? untracked(() => this.store.views(b) - this.store.views(a)) : b.id - a.id);
  });

  pick(c: string) { this.category.set(c); this.limit.set(20); }
}