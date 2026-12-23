import { Component, ElementRef, inject, ViewChild, AfterViewInit, computed, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CATEGORIES } from '../../core/data/prompt.data';
import { PromptCard } from '../../shared/components/prompt-card/prompt-card.component';
import { Icon } from '../../shared/components/icon/icon.component';
import { Dropdown } from '../../shared/components/dropdown/dropdown.component';
import { Appear } from '../../shared/directives/appear.directive';

import { Infinite } from '../../shared/directives/infinite.directive';

import { Session } from '../../core/services/session.service';

import { PromptStore } from '../../core/services/prompt-store.service';

@Component({
  selector: 'app-search',
  standalone: true,
  imports: [Infinite, RouterLink, PromptCard, Appear, Icon, Dropdown],
  templateUrl: './search.page.html',
})
export class SearchPage implements AfterViewInit {
  private store = inject(PromptStore);
  @ViewChild('box') box!: ElementRef<HTMLInputElement>;
  categories = CATEGORIES;
  query = signal('');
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
    const q = this.query().toLowerCase().trim();
    return this.store.all().filter(p =>
      (this.category() === 'All' || p.category === this.category()) &&
      `${p.title} ${p.description ?? ''} ${p.text}`.toLowerCase().includes(q))
      .sort((a, b) => this.order() === 'likes' ? b.likes - a.likes
        : this.order() === 'views' ? parseFloat(b.views) - parseFloat(a.views) : b.id - a.id);
  });

  ngAfterViewInit() { this.box.nativeElement.focus(); }
  search(v: string) { this.query.set(v); this.limit.set(20); }
  pick(c: string) { this.category.set(c); this.limit.set(20); }
}
