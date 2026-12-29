import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Session } from '../../core/services/session.service';
import { Avatar } from '../../shared/components/avatar/avatar.component';
import { PageBar } from '../../shared/components/page-bar/page-bar.component';

@Component({
  selector: 'app-edit-profile',
  standalone: true,
  imports: [Avatar, PageBar],
  templateUrl: './edit-profile.page.html',
})
export class EditProfilePage {
  session = inject(Session);
  private router = inject(Router);
  error = signal('');
  photo(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 1_000_000) { this.error.set('Choose an image under 1 MB.'); return; }
    const r = new FileReader();
    r.onload = async () => this.error.set(await this.session.update({ photo: r.result as string }));
    r.readAsDataURL(file);
  }
  async save(e: Event) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target as HTMLFormElement)) as Record<string, string>;
    if (this.session.usernameTaken(d['username'], this.session.account())) { this.error.set('This username is not available.'); return; }
    const error = await this.session.update(d);
    if (error) { this.error.set(error); return; }
    this.router.navigateByUrl('/profile');
  }
}
