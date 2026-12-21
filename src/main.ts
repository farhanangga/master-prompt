import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { Root } from './app/root';
import { HomePage } from './app/home.page';
import { SearchPage } from './app/search.page';

bootstrapApplication(Root, {
  providers: [provideRouter([
    { path: '', component: HomePage },
    { path: 'search', component: SearchPage },
    { path: '**', redirectTo: '' },
  ], withInMemoryScrolling({ scrollPositionRestoration: 'top' }))],
}).catch(console.error);
