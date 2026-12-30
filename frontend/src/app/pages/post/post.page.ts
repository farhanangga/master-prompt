import { Skeleton } from '../../shared/components/skeleton/skeleton.component';
import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { postPath } from '../../core/data/share';
import { Session } from '../../core/services/session.service';
import { PromptCard } from '../../shared/components/prompt-card/prompt-card.component';
import { PromptModal } from '../../shared/components/prompt-modal/prompt-modal.component';

import { PromptStore } from '../../core/services/prompt-store.service';

@Component({
  selector: 'app-post',
  standalone: true,
  imports: [Skeleton, RouterLink, PromptCard, PromptModal],
  template: `
    <main class="post">
      @if (post(); as p) {
        @for (item of [p]; track item.id) {
          <app-prompt-card [prompt]="item" />
          @if (open()) { <app-prompt-modal [prompt]="item" (closed)="close()" /> }
        }
      } @else if (store.loading()) {
        <app-skeleton [count]="1" />
      } @else {
        <p>This prompt was not found.</p>
      }
      <a class="btn" [routerLink]="session.loggedIn() ? '/dashboard' : '/'">See more prompts</a>
    </main>
  `,
})
export class PostPage {
  store = inject(PromptStore);
  session = inject(Session);
  private router = inject(Router);
  private params = toSignal(inject(ActivatedRoute).paramMap);
  open = signal(true);
  post = () => this.store.everything().find(p => (!p.archived || (this.session.loggedIn() && this.store.isMine(p))) && postPath(p) === `/dashboard/${this.params()?.get('author')}/${this.params()?.get('id')}`);
  close() { this.open.set(false); this.router.navigateByUrl(this.session.loggedIn() ? '/dashboard' : '/'); }
}
