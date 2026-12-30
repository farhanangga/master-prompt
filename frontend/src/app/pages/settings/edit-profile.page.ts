import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CardView } from '../../core/models/prompt.model';
import { cropSquare, toJpeg } from '../../core/services/image';
import { CardViewEditor } from '../../shared/components/card-view/card-view.component';
import { Session } from '../../core/services/session.service';
import { Avatar } from '../../shared/components/avatar/avatar.component';
import { PageBar } from '../../shared/components/page-bar/page-bar.component';

@Component({
  selector: 'app-edit-profile',
  standalone: true,
  imports: [Avatar, CardViewEditor, PageBar],
  templateUrl: './edit-profile.page.html',
})
export class EditProfilePage {
  session = inject(Session);
  private router = inject(Router);
  error = signal('');
  // foto yang sedang diatur; kosong berarti editor tertutup
  picked = signal('');
  busy = signal(false);
  saving = signal(false);
  center: CardView = { fit: 'cover', x: 50, y: 50, zoom: 1 };

  async photo(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = ''; // file yang sama bisa dipilih lagi setelah Cancel
    if (!file) return;
    if (!file.type.startsWith('image/')) { this.error.set('Choose an image file.'); return; }
    if (file.size > 10_000_000) { this.error.set('Choose an image under 10 MB.'); return; }
    this.error.set('');
    try { this.picked.set(await toJpeg(file)); }
    catch { this.error.set('This image could not be read. Try another file.'); }
  }
  async usePhoto(view: CardView) {
    const src = this.picked();
    this.busy.set(true);
    this.error.set(await this.session.update({ photo: await cropSquare(src, view) }));
    this.busy.set(false);
  }
  async save(e: Event) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target as HTMLFormElement)) as Record<string, string>;
    if (this.session.usernameTaken(d['username'], this.session.account())) { this.error.set('This username is not available.'); return; }
    if (this.saving()) return;
    this.saving.set(true);
    const error = await this.session.update(d);
    this.saving.set(false);
    if (error) { this.error.set(error); return; }
    this.router.navigateByUrl('/profile');
  }
}
