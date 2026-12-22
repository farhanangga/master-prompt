import { Component, computed, inject, signal } from '@angular/core';
import { CATEGORIES, PROMPTS } from '../../core/data/prompt.data';
import { Session } from '../../core/services/session.service';
import { PromptCard } from '../../shared/components/prompt-card/prompt-card.component';
import { Dropdown } from '../../shared/components/dropdown/dropdown.component';
import { Icon } from '../../shared/components/icon/icon.component';
import { Appear } from '../../shared/directives/appear.directive';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [PromptCard, Appear, Icon, Dropdown],
  templateUrl: './dashboard.page.html',
})
export class DashboardPage {
  session = inject(Session);
  categories = CATEGORIES;
  selects = [
    { key: 'tool', label: 'AI tool', options: [['', 'All tools'], ['ChatGPT', 'ChatGPT'], ['Claude', 'Claude'], ['Gemini', 'Gemini']] },
    { key: 'language', label: 'Language', options: [['', 'All languages'], ['English', 'English'], ['Indonesian', 'Indonesian']] },
    { key: 'period', label: 'Added', options: [['', 'Any time'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']] },
    { key: 'likes', label: 'Likes', options: [['', 'Any number'], ['50', '50 or more'], ['100', '100 or more'], ['150', '150 or more']] },
    { key: 'show', label: 'Show', options: [['', 'All prompts'], ['saved', 'Saved by me'], ['liked', 'Liked by me']] },
  ];
  private empty = { q: '', category: 'All', tool: '', language: '', period: '', likes: '', show: '' };
  f = signal(this.empty);
  order = signal('new');
  limit = signal(20);
  panel = signal(false);
  active = computed(() => Object.entries(this.f()).filter(([k, v]) => v !== this.empty[k as keyof typeof this.empty]).length);
  results = computed(() => {
    const f = this.f(), q = f.q.toLowerCase().trim();
    const mine = f.show === 'saved' ? this.session.saved() : f.show === 'liked' ? this.session.liked() : null;
    return PROMPTS.filter(p =>
      `${p.title} ${p.text} ${p.author}`.toLowerCase().includes(q) &&
      (f.category === 'All' || p.category === f.category) &&
      (!f.tool || p.tool === f.tool) && (!f.language || p.language === f.language) &&
      (!f.period || p.days <= +f.period) && p.likes >= +f.likes && (!mine || mine.includes(p.id)))
      .sort((a, b) => this.order() === 'likes' ? b.likes - a.likes
        : this.order() === 'views' ? parseFloat(b.views) - parseFloat(a.views) : b.id - a.id);
  });
  set(key: string, value: string) { this.f.update(f => ({ ...f, [key]: value })); this.limit.set(20); }
  value(key: string) { return this.f()[key as keyof typeof this.empty]; }
  reset() { this.f.set(this.empty); this.limit.set(20); }
}
