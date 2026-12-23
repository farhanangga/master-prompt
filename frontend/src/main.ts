import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

document.documentElement.lang = 'en';
const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
if (icon) { icon.type = 'image/png'; icon.href = 'icon-1.png'; }

bootstrapApplication(AppComponent, appConfig).catch(console.error);
