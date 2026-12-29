import { Component, HostListener, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { postPath } from '../../core/data/share';
import { Toast } from '../../core/services/toast.service';
import { CATEGORIES } from '../../core/data/prompt.data';
import { PromptStore } from '../../core/services/prompt-store.service';
import { Session } from '../../core/services/session.service';
import { Icon } from '../../shared/components/icon/icon.component';

import { CardView, Prompt } from '../../core/models/prompt.model';

import { CardViewEditor } from '../../shared/components/card-view/card-view.component';

import { PageBar } from '../../shared/components/page-bar/page-bar.component';

const CENTER: CardView = { fit: 'cover', x: 50, y: 50 };
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

@Component({
  selector: 'app-create',
  standalone: true,
  imports: [Icon, CardViewEditor, PageBar],
  templateUrl: './create.page.html',
})
export class CreatePage {
  session = inject(Session);
  private store = inject(PromptStore);
  private router = inject(Router);

  categories = [...CATEGORIES.slice(1), 'Other'];
  tools = ['ChatGPT', 'Claude', 'Gemini'];
  languages = ['English', 'Indonesian'];

  title = signal('');
  description = signal('');
  text = signal('');
  category = signal('Image');
  selected = signal(['ChatGPT']);
  // minimal satu tool tetap terpilih
  toggleTool(t: string) {
    this.selected.update(l => !l.includes(t) ? this.tools.filter(x => x === t || l.includes(x)) : l.length > 1 ? l.filter(x => x !== t) : l);
  }
  tags = signal<string[]>([]);
  draft = signal('');
  readonly maxTags = 5;
  // koma memisahkan tag; tanda # dan duplikat (beda huruf besar/kecil) dibuang
  addTags(value: string) {
    this.tags.update(list => value.split(',').reduce((all, part) => {
      const tag = part.replace(/#/g, '').trim().replace(/\s+/g, ' ').slice(0, 24);
      return tag && all.length < this.maxTags && !all.some(x => x.toLowerCase() === tag.toLowerCase()) ? [...all, tag] : all;
    }, list));
    this.draft.set('');
  }
  typeTag(input: HTMLInputElement) {
    if (!input.value.includes(',')) { this.draft.set(input.value); return; }
    this.addTags(input.value); input.value = '';
  }
  removeTag(tag: string) { this.tags.update(list => list.filter(x => x !== tag)); }
  tagKey(e: KeyboardEvent) {
    if (e.key === 'Enter') { e.preventDefault(); this.addTags(this.draft()); }
    else if (e.key === 'Backspace' && !this.draft()) this.tags.update(list => list.slice(0, -1));
  }
  language = signal('English');
  image = signal('');
  view = signal<CardView>(CENTER);
  adjusting = signal(false);
  busy = signal(false);
  dragging = signal(false);
  error = signal('');
  private toast = inject(Toast);
  // /edit/:id memakai form yang sama
  private id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));
  editing?: Prompt;
  private publishing = false;

  constructor() {
    if (this.id) this.store.ready().then(() => this.fill());
  }
  private fill() {
    const p = this.editing = this.store.everything().find(x => x.id === this.id && this.store.isMine(x));
    if (!p) this.router.navigateByUrl('/profile', { replaceUrl: true });
    if (!p) return;
    this.title.set(p.title); this.description.set(p.description ?? ''); this.text.set(p.text);
    this.category.set(p.category); this.tags.set(p.tags ?? []); this.selected.set(p.tools); this.language.set(p.language); this.image.set(p.image); this.view.set(p.view ?? CENTER);
  }
  changed() {
    const p = this.editing!;
    return this.title() !== p.title || this.description() !== (p.description ?? '') || this.text() !== p.text || this.category() !== p.category
      || this.tags().join() !== (p.tags ?? []).join() || !!this.draft().trim()
      || this.selected().join() !== p.tools.join() || this.language() !== p.language || this.image() !== p.image
      || JSON.stringify(this.view()) !== JSON.stringify(p.view ?? CENTER);
  }

  private depth = 0; // dragenter/leave juga terpicu oleh elemen anak
  private job = 0;   // hanya gambar terakhir yang dipakai

  private hasFiles(e: DragEvent) { return !!e.dataTransfer?.types.includes('Files'); }

  @HostListener('window:dragenter', ['$event'])
  enter(e: DragEvent) { if (!this.hasFiles(e)) return; e.preventDefault(); this.depth++; this.dragging.set(true); }
  @HostListener('window:dragover', ['$event'])
  over(e: DragEvent) { if (this.hasFiles(e)) e.preventDefault(); }
  @HostListener('window:dragleave', ['$event'])
  leave(e: DragEvent) { if (this.hasFiles(e) && --this.depth <= 0) this.stop(); }
  @HostListener('window:drop', ['$event'])
  drop(e: DragEvent) {
    if (!this.hasFiles(e)) return;
    e.preventDefault(); // jangan sampai browser membuka filenya
    this.stop();
    this.load(e.dataTransfer?.files[0]);
  }
  @HostListener('window:dragend')
  stop() { this.depth = 0; this.dragging.set(false); }
  @HostListener('window:paste', ['$event'])
  paste(e: ClipboardEvent) {
    const file = e.clipboardData?.files[0];
    if (file) { e.preventDefault(); this.load(file); }
  }

  pick(input: HTMLInputElement) { this.load(input.files?.[0]); input.value = ''; }

  async load(file?: File) {
    if (!file) return;
    if (!TYPES.includes(file.type)) { this.error.set('Use a JPG, PNG, WebP or GIF image.'); return; }
    if (file.size > 10_000_000) { this.error.set('Choose an image under 10 MB.'); return; }
    const job = ++this.job;
    this.busy.set(true);
    this.error.set('');
    try {
      const data = await this.shrink(file);
      if (job === this.job) { this.image.set(data); this.view.set(CENTER); }
    } catch {
      if (job === this.job) this.error.set('This image could not be read. Try another file.');
    }
    if (job === this.job) this.busy.set(false);
  }

  // diperkecil supaya muat di penyimpanan browser
  private async shrink(file: File) {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k));
    c.height = Math.max(1, Math.round(bmp.height * k));
    const g = c.getContext('2d')!;
    g.fillStyle = 'white'; // area transparan jadi putih di JPEG
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    return c.toDataURL('image/jpeg', .82);
  }

  clear() { this.job++; this.busy.set(false); this.image.set(''); }

  async publish(e: Event) {
    e.preventDefault();
    const title = this.title().trim(), text = this.text().trim();
    const missing = [!this.image() && 'an image', !title && 'a title', !text && 'the prompt'].filter(Boolean);
    if (this.busy() || missing.length) {
      this.error.set(this.busy() ? 'The image is still processing.' : `Add ${missing.join(', ')} to publish.`);
      return;
    }
    if (this.publishing || (this.id && !this.editing)) return;
    this.addTags(this.draft()); // tag yang belum di-Enter tetap ikut
    const fields = { tags: this.tags(), title, description: this.description().trim(), text, image: this.image(), view: this.view(), category: this.category(), tools: this.selected(), language: this.language() };
    if (this.editing) {
      this.publishing = true;
      const error = await this.store.update(this.editing.id, fields);
      this.publishing = false;
      if (error) { this.error.set(error); return; }
      this.toast.show('Changes saved');
      if (this.editing.archived) this.router.navigateByUrl('/settings/archive');
      else this.router.navigateByUrl(postPath(this.editing));
      return;
    }
    const name = this.session.user().username, id = Date.now();
    const author = name.charAt(0).toUpperCase() + name.slice(1);
    this.publishing = true;
    const error = await this.store.add({
      id, created: id, tags: this.tags(), owner: this.session.account(), title, description: this.description().trim(), text, author, image: this.image(), view: this.view(),
      category: this.category(), tools: this.selected(), language: this.language(), likes: 0, views: '0', days: 0,
    });
    this.publishing = false;
    if (error) { this.error.set(error); return; }
    // ID dari server berbeda: cari postingan terbaru milik sendiri
    const newest = this.store.all().filter(p => this.store.isMine(p)).sort((a, b) => b.id - a.id)[0];
    this.router.navigate(['/dashboard', author.toLowerCase(), this.session.live() ? newest?.id ?? '' : id]);
  }
}
