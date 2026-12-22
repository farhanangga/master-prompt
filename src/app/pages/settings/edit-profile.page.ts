import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Session } from '../../core/services/session.service';
import { Avatar } from '../../shared/components/avatar/avatar.component';

@Component({
  selector: 'app-edit-profile',
  standalone: true,
  imports: [RouterLink, Avatar],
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
    r.onload = () => { this.session.update({ photo: r.result as string }); this.error.set(''); };
    r.readAsDataURL(file);
  }
  save(e: Event) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target as HTMLFormElement)) as Record<string, string>;
    this.session.update(d);
    this.router.navigateByUrl('/profile');
  }
}
