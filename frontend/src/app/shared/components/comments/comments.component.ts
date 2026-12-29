import { Component, ElementRef, OnInit, ViewChild, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { sampleComments } from '../../../core/data/comments.data';
import { AUTHORS, PROMPTS, Prompt } from '../../../core/data/prompt.data';
import { Comment, CommentStore } from '../../../core/services/comment-store.service';
import { DEMO_ID, Session } from '../../../core/services/session.service';

const PAGE = 6;

interface Person { username: string; name: string; photo: string; }

@Component({
  selector: 'app-comments',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet],
  templateUrl: './comments.component.html',
})
export class Comments implements OnInit {
  prompt = input.required<Prompt>();
  /** username yang profilnya sedang dibuka dari komentar */
  visit = output<string>();

  session = inject(Session);
  private store = inject(CommentStore);
  private host: ElementRef<HTMLElement> = inject(ElementRef);
  @ViewChild('box') box?: ElementRef<HTMLInputElement>;

  private samples: Comment[] = [];
  now = signal(Date.now());
  text = signal('');
  replyTo = signal<{ root: string; username: string } | null>(null);
  opened = signal<string[]>([]);
  limit = signal(PAGE);
  error = signal('');
  // kata "@..." yang sedang diketik; null kalau daftar saran tertutup
  query = signal<string | null>(null);
  active = signal(0);

  ngOnInit() {
    const p = this.prompt();
    if (this.session.live()) this.store.load(p.id);
    else if (PROMPTS.some(x => x.id === p.id)) this.samples = sampleComments(p.id, p.days, this.now());
  }

  private all = computed(() => [...this.samples, ...this.store.own().filter(c => c.post === this.prompt().id)]);
  total = computed(() => this.all().length);
  /** komentar utama terbaru di atas, balasan berurutan dari yang terlama */
  threads = computed(() => this.all().filter(c => !c.parent).sort((a, b) => b.created - a.created)
    .map(c => ({ ...c, replies: this.all().filter(r => r.parent === c.id).sort((a, b) => a.created - b.created) })));

  // semua orang yang bisa di-tag
  private people = computed(() => {
    if (this.session.live()) {
      const others: Person[] = Object.values(this.session.people()).map(p => ({ ...p, name: p.name ?? p.username }));
      const me = this.session.user().username;
      return this.session.loggedIn() ? [this.session.user(), ...others.filter(p => p.username !== me)] : others;
    }
    const accounts = this.session.accounts();
    const samples: Person[] = AUTHORS.slice(1).map(a => ({ username: a.toLowerCase(), name: a, photo: '' }));
    return [...Object.values(accounts).map(a => a.user), ...samples];
  });
  suggestions = computed(() => {
    const q = this.query();
    if (q === null) return [];
    const me = this.session.user().username;
    // penulis postingan dan peserta diskusi ditampilkan lebih dulu
    const involved = new Set([this.prompt().author, ...this.all().map(c => this.person(c.by).username)].map(x => x.toLowerCase()));
    return this.people()
      .filter(p => p.username !== me && (p.username.startsWith(q) || p.name.toLowerCase().startsWith(q)))
      .sort((a, b) => Number(involved.has(b.username)) - Number(involved.has(a.username)))
      .slice(0, 5);
  });

  person(by: string): Person {
    if (this.session.live()) {
      const username = by.toLowerCase();
      if (this.session.loggedIn() && username === this.session.user().username) return this.session.user();
      const known = this.session.people()[username];
      return { username, name: known?.name ?? by, photo: known?.photo ?? '' };
    }
    // komentar user menyimpan ID akun, komentar contoh menyimpan nama
    const id = by === 'Raka' ? DEMO_ID : by;
    return this.session.accounts()[id]?.user ?? { username: by.toLowerCase(), name: by, photo: '' };
  }
  parts(text: string) {
    return text.split(/((?<![\w@.])@[a-z0-9_]+)/gi).map(part => {
      const username = part.startsWith('@') ? part.slice(1).toLowerCase() : '';
      return { part, username: username && (this.session.live() || this.people().some(p => p.username === username)) ? username : '' };
    });
  }
  ago(time: number) {
    const min = Math.floor((this.now() - time) / 60_000);
    if (min < 1) return 'now';
    if (min < 60) return min + 'm';
    if (min < 1440) return Math.floor(min / 60) + 'h';
    if (min < 10080) return Math.floor(min / 1440) + 'd';
    return Math.floor(min / 10080) + 'w';
  }

  // ID komentar yang sedang menunggu konfirmasi hapus
  confirming = signal('');
  deleteError = signal('');
  mine(c: Comment) {
    if (!this.session.loggedIn()) return false;
    return this.session.live() ? c.by.toLowerCase() === this.session.user().username : c.by === this.session.account();
  }
  async remove(c: Comment) {
    const error = await this.store.remove(c.id);
    this.deleteError.set(error);
    if (error) return;
    this.confirming.set('');
    if (this.replyTo()?.root === c.id) this.cancelReply();
  }

  toggle(id: string) { this.opened.update(l => l.includes(id) ? l.filter(x => x !== id) : [...l, id]); }

  reply(root: string, by: string) {
    const username = this.person(by).username;
    this.replyTo.set({ root, username });
    this.fill(username === this.session.user().username ? '' : `@${username} `);
  }
  cancelReply() { this.replyTo.set(null); this.fill(''); }

  type(input: HTMLInputElement) {
    this.text.set(input.value);
    this.error.set('');
    this.track(input);
  }
  track(input: HTMLInputElement) {
    const found = input.value.slice(0, input.selectionStart ?? 0).match(/(?:^|\s)@([a-z0-9_]*)$/i);
    const q = found ? found[1].toLowerCase() : null;
    if (q !== this.query()) { this.query.set(q); this.active.set(0); }
  }
  key(e: KeyboardEvent) {
    const n = this.suggestions().length;
    if (!n || e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') this.active.update(i => (i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
    else if (e.key === 'Enter' || e.key === 'Tab') this.tag(this.suggestions()[this.active()].username);
    else if (e.key === 'Escape') this.query.set(null); // modal tetap terbuka
    else return;
    e.preventDefault();
  }
  tag(username: string) {
    const input = this.box!.nativeElement;
    const at = input.selectionStart ?? input.value.length;
    const before = input.value.slice(0, at).replace(/@[a-z0-9_]*$/i, `@${username} `);
    this.fill(before + input.value.slice(at).replace(/^\s/, ''), before.length);
  }
  private fill(value: string, caret = value.length) {
    this.text.set(value);
    this.query.set(null);
    const input = this.box?.nativeElement;
    if (!input) return;
    input.value = value;
    input.focus();
    input.setSelectionRange(caret, caret);
  }

  private sending = false;
  async send(e: Event) {
    e.preventDefault();
    const text = this.text().trim();
    if (!text || !this.session.loggedIn() || this.sending) return;
    const root = this.replyTo()?.root;
    const id = 'c' + Date.now() + Math.random().toString(36).slice(2, 6);
    this.now.set(Date.now());
    this.sending = true;
    const { id: saved, error } = await this.store.add({ id, post: this.prompt().id, parent: root, by: this.session.account(), text, created: this.now() });
    this.sending = false;
    if (error) { this.error.set(error); return; }
    this.now.set(Date.now());
    if (root) this.opened.update(l => l.includes(root) ? l : [...l, root]);
    // pastikan utas tujuan ikut tampil
    const index = this.threads().findIndex(t => t.id === (root ?? saved));
    this.limit.update(n => Math.max(n, index + 1));
    this.replyTo.set(null);
    this.fill('');
    setTimeout(() => this.host.nativeElement.querySelector(`[data-id="${saved}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }
}
