import { AfterViewInit, Component, ElementRef, ViewChild, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { findSim } from '../../../core/data/people';
import { findAuthor } from '../../../core/data/users';
import { DEMO_ID, Session } from '../../../core/services/session.service';
import { Icon } from '../icon/icon.component';

export type FollowTab = 'followers' | 'following';
const PAGE = 30;

@Component({
  selector: 'app-follow-modal',
  standalone: true,
  imports: [RouterLink, Icon],
  template: `
    <dialog #dlg class="follow-modal" aria-labelledby="follow-title" (close)="closed.emit()" (click)="$event.target === dlg ? dlg.close() : null">
      <div class="follow-box">
        <header>
          <button type="button" class="ico back" aria-label="Back" (click)="dlg.close()"><app-icon name="chevron" /></button>
          <h2 id="follow-title">&#64;{{ username() }}</h2>
          <button type="button" class="ico close" aria-label="Close" (click)="dlg.close()"><app-icon name="close" /></button>
        </header>
        <div class="follow-tabs">
          @for (t of tabs; track t) {
            <button type="button" [class.active]="tab() === t" [attr.aria-pressed]="tab() === t" (click)="switch(t)">{{ t === 'followers' ? 'Followers' : 'Following' }} <small>{{ lists()[t].length }}</small></button>
          }
        </div>
        <input #box type="search" placeholder="Search name or username" aria-label="Search people" [value]="query()" (input)="search($any($event.target).value)">
        <ul>
          @for (p of found().slice(0, limit()); track p.key) {
            <li>
              <a [routerLink]="['/', p.username]" (click)="dlg.close()">
                <i aria-hidden="true">@if (p.photo) { <img [src]="p.photo" alt=""> } @else { {{ p.name.charAt(0) }} }</i>
                <span><b>{{ p.username }}</b><small>{{ p.name }}</small></span>
              </a>
              @if (p.username !== session.user().username) {
                <button type="button" class="btn" [class.ghost]="session.following().includes(p.key)" [attr.aria-pressed]="session.following().includes(p.key)" (click)="session.follow(p.key)">{{ session.following().includes(p.key) ? 'Following' : 'Follow' }}</button>
              }
            </li>
          } @empty {
            <li class="none muted">{{ query() ? 'No one matches your search.' : tab() === 'followers' ? 'No followers yet.' : 'Not following anyone yet.' }}</li>
          }
          @if (found().length > limit()) { <li class="none"><button type="button" class="btn ghost" (click)="limit.set(limit() + 30)">Show more</button></li> }
        </ul>
      </div>
    </dialog>
  `,
})
export class FollowModal implements AfterViewInit {
  username = input.required<string>();
  start = input<FollowTab>('followers');
  /** kunci follow (lihat followKey), selalu mengikuti data terbaru */
  lists = input.required<Record<FollowTab, string[]>>();
  closed = output<void>();
  @ViewChild('dlg') dlg!: ElementRef<HTMLDialogElement>;
  @ViewChild('box') box!: ElementRef<HTMLInputElement>;
  session = inject(Session);

  tabs: FollowTab[] = ['followers', 'following'];
  private picked = signal<FollowTab | null>(null);
  tab = computed(() => this.picked() ?? this.start());
  query = signal('');
  limit = signal(PAGE);

  // semua baris yang pernah tampil selama modal terbuka, supaya tidak hilang setelah unfollow
  private seen: Record<FollowTab, Set<string>> = { followers: new Set(), following: new Set() };
  private keys = computed(() => {
    const seen = this.seen[this.tab()];
    this.lists()[this.tab()].forEach(k => seen.add(k));
    return [...seen];
  });
  private people = computed(() => this.keys().map(key => {
    const lower = key.toLowerCase();
    if (this.session.live()) {
      const me = this.session.loggedIn() && lower === this.session.user().username;
      const u = me ? this.session.user() : this.session.people()[lower];
      return { key, username: lower, photo: u?.photo ?? '', name: u?.name ?? key };
    }
    const user = key === 'Raka' ? this.session.accounts()[DEMO_ID].user : this.session.findByUsername(lower)?.[1].user;
    return { key, username: user?.username ?? lower, photo: user?.photo ?? '', name: user?.name ?? findSim(lower)?.name ?? findAuthor(lower) ?? key };
  }));
  found = computed(() => {
    const q = this.query().trim().toLowerCase().replace(/^@/, '');
    return q ? this.people().filter(p => p.username.includes(q) || p.name.toLowerCase().includes(q)) : this.people();
  });

  ngAfterViewInit() {
    this.dlg.nativeElement.showModal();
    // di HP jangan langsung fokus, supaya keyboard tidak menutupi daftar
    if (matchMedia('(min-width: 561px)').matches) this.box.nativeElement.focus();
  }
  switch(t: FollowTab) { this.picked.set(t); this.search(''); }
  search(q: string) { this.query.set(q); this.limit.set(PAGE); }
}
