import { Skeleton } from '../../shared/components/skeleton/skeleton.component';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PromptStore } from '../../core/services/prompt-store.service';
import { Toast } from '../../core/services/toast.service';
import { PageBar } from '../../shared/components/page-bar/page-bar.component';
import { PromptCard } from '../../shared/components/prompt-card/prompt-card.component';

@Component({
  selector: 'app-archive',
  standalone: true,
  imports: [Skeleton, RouterLink, PageBar, PromptCard],
  template: `
    <main class="settings archive">
      <app-page-bar heading="Archived posts" fallback="/settings" />
      @if (store.loading()) {
        <section class="grid"><app-skeleton [count]="4" /></section>
      } @else if (store.archived().length) {
        <p class="muted">Only you can see these. Open a post to edit or delete it.</p>
        <section class="grid">
          @for (p of store.archived(); track p.id) {
            <div>
              <app-prompt-card [prompt]="p" />
              <button type="button" class="btn ghost" [class.loading]="restoring() === p.id" [disabled]="restoring() === p.id" [attr.aria-label]="'Restore ' + p.title" (click)="restore(p.id)">Restore</button>
            </div>
          }
        </section>
      } @else {
        <div class="blank">
          <b>Your archive is empty</b>
          <p>To hide a post from others, open it, choose the three dots, then Archive post.</p>
          <a class="btn" routerLink="/profile">Go to my posts</a>
        </div>
      }
    </main>
  `,
})
export class ArchivePage {
  store = inject(PromptStore);
  private toast = inject(Toast);
  restoring = signal(0);
  async restore(id: number) {
    this.restoring.set(id);
    const error = await this.store.update(id, { archived: false });
    this.restoring.set(0);
    if (error) this.toast.show(error);
    else this.toast.show('Post restored to your profile', () => this.store.update(id, { archived: true }));
  }
}
