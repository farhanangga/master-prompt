import { Component, HostListener, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CATEGORIES } from '../../core/data/prompt.data';
import { PromptStore } from '../../core/services/prompt-store.service';
import { Session } from '../../core/services/session.service';
import { Icon } from '../../shared/components/icon/icon.component';

const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

@Component({
  selector: 'app-create',
  standalone: true,
  imports: [Icon],
  templateUrl: './create.page.html',
})
export class CreatePage {
  session = inject(Session);
  private store = inject(PromptStore);
  private router = inject(Router);

  categories = CATEGORIES.slice(1);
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
  language = signal('English');
  image = signal('');
  busy = signal(false);
  dragging = signal(false);
  error = signal('');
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
      if (job === this.job) this.image.set(data);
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

  publish(e: Event) {
    e.preventDefault();
    const title = this.title().trim(), text = this.text().trim();
    const missing = [!this.image() && 'an image', !title && 'a title', !text && 'the prompt'].filter(Boolean);
    if (this.busy() || missing.length) {
      this.error.set(this.busy() ? 'The image is still processing.' : `Add ${missing.join(', ')} to publish.`);
      return;
    }
    const name = this.session.user().username, id = Date.now();
    const author = name.charAt(0).toUpperCase() + name.slice(1);
    const saved = this.store.add({
      id, created: id, mine: true, title, description: this.description().trim(), text, author, image: this.image(),
      category: this.category(), tools: this.selected(), language: this.language(), likes: 0, views: '0', days: 0,
    });
    if (saved) this.router.navigate(['/dashboard', author.toLowerCase(), id]);
    else this.error.set('Browser storage is full. Delete one of your older posts, then publish again.');
  }
}
