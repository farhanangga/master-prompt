import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnDestroy, OnInit, Output, ViewChild, inject, signal } from '@angular/core';
import { Location } from '@angular/common';
import { postPath } from '../../../core/data/share';
import { Router, RouterLink } from '@angular/router';
import { Prompt } from '../../../core/data/prompt.data';
import { Session } from '../../../core/services/session.service';
import { Icon } from '../icon/icon.component';
import { Comments } from '../comments/comments.component';
import { Toast } from '../../../core/services/toast.service';

import { PromptStore } from '../../../core/services/prompt-store.service';

@Component({
  selector: 'app-prompt-modal',
  standalone: true,
  imports: [Icon, RouterLink, Comments],
  templateUrl: './prompt-modal.component.html',
})
export class PromptModal implements OnInit, AfterViewInit, OnDestroy {
  private location = inject(Location);
  private back = '';
  // alamat browser mengikuti postingan yang sedang dibuka
  ngOnInit() {
    this.back = this.location.path();
    this.location.replaceState(postPath(this.prompt));
    this.store.addView(this.prompt);
  }
  ngOnDestroy() {
    if (this.location.path() === postPath(this.prompt)) this.location.replaceState(this.back);
  }
  // kalau sudah berada di profil itu, cukup tutup modal
  leave() { this.closeIfCurrent(this.session.profileLink(this.prompt.author)[1]); }
  closeIfCurrent(target: string) {
    if (this.back === '/' + target || (this.back === '/profile' && target === this.session.user().username)) this.dlg.nativeElement.close();
  }
  share() {
    const url = window.location.origin + this.location.prepareExternalUrl(postPath(this.prompt));
    if (navigator.share) { navigator.share({ title: this.prompt.title, url }).catch(() => {}); return; }
    navigator.clipboard?.writeText(url)
      .then(() => this.note.set('Link copied: ' + url))
      .catch(() => this.note.set(url));
  }
  @Input({ required: true }) prompt!: Prompt;
  @Output() closed = new EventEmitter<void>();
  @ViewChild('dlg') dlg!: ElementRef<HTMLDialogElement>;
  private router = inject(Router);
  broken = signal(false);
  note = signal('');
  fullDesc = signal(false);
  fullText = signal(false);
  // potong berdasarkan jumlah huruf dan baris
  cut(text: string, max: number) {
    const short = text.split('\n').slice(0, 6).join('\n').slice(0, max);
    return short === text ? text : short.trimEnd() + '…';
  }
  link(tool: string) {
    const q = encodeURIComponent(this.prompt.text);
    if (tool === 'Claude') return 'https://claude.ai/new?q=' + q;
    // Gemini tidak menerima prompt lewat URL, jadi disalin dulu
    if (tool === 'Gemini') return 'https://gemini.google.com/app';
    return 'https://chatgpt.com/?q=' + q;
  }
  ngAfterViewInit() { this.dlg.nativeElement.showModal(); }
  session = inject(Session);
  act(kind: 'copy' | 'saved' | 'liked') {
    if (!this.session.loggedIn()) { this.router.navigateByUrl('/signin'); return; }
    if (kind === 'copy') navigator.clipboard?.writeText(this.prompt.text).then(() => this.note.set('Prompt copied.'));
    else this.session.toggle(kind, this.prompt.id);
  }
  store = inject(PromptStore);
  private toast = inject(Toast);
  @ViewChild('opts') opts!: ElementRef<HTMLDialogElement>;
  confirming = signal(false);
  // tiga tampilan: tamu, postingan orang lain, postingan sendiri
  view(): 'guest' | 'other' | 'own' {
    if (!this.session.loggedIn()) return 'guest';
    return this.store.isMine(this.prompt) ? 'own' : 'other';
  }
  // unduhan dinamai {idPost}-{judul}.jpg, sama seperti di server
  fileName() {
    const slug = this.prompt.title.toLowerCase().replace(/[^a-z0-9_]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'image';
    const jpg = /^(data:image\/jpeg|\/api\/uploads\/.*\.jpg)/.test(this.prompt.image);
    return `${this.prompt.id}-${slug}${jpg ? '.jpg' : ''}`;
  }
  options() { this.confirming.set(false); this.note.set(''); this.opts.nativeElement.showModal(); }
  working = signal(false);
  async setArchived(archived: boolean) {
    const id = this.prompt.id;
    if (this.working()) return;
    this.working.set(true);
    const error = await this.store.update(id, { archived });
    this.working.set(false);
    if (error) { this.note.set(error); return; }
    this.toast.show(archived ? 'Post archived' : 'Post restored to your profile', () => this.store.update(id, { archived: !archived }));
    this.done();
  }
  async remove() {
    if (this.working()) return;
    this.working.set(true);
    const error = await this.store.remove(this.prompt.id);
    this.working.set(false);
    if (error) { this.note.set(error); return; }
    this.toast.show('Post deleted');
    this.done();
  }
  private done() {
    this.opts.nativeElement.close();
    if (this.back.startsWith('/dashboard/')) this.router.navigateByUrl('/profile');
    else this.dlg.nativeElement.close();
  }
  forGemini() {
    navigator.clipboard?.writeText(this.prompt.text)
      .then(() => this.note.set('Prompt copied, paste it into Gemini.'))
      .catch(() => this.note.set('Automatic copy failed.'));
  }
}
