import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

// Konten statis per kategori. Bagian [kurung] otomatis disorot.
const SAMPLES = [
  {
    name: 'Image',
    about: 'Portraits, product shots and illustration styles.',
    text: 'Create a studio product photo of [product] on a [color] backdrop. Soft light from the left, a gentle shadow, sharp focus on the texture, and empty space at the top for a headline.',
  },
  {
    name: 'Coding',
    about: 'Code review, debugging and refactoring.',
    text: 'Act as a senior [language] developer. Review the code below for bugs, security risks and readability. List the problems by severity, then show a fixed version and explain each change.\n\n[paste your code]',
  },
  {
    name: 'Marketing',
    about: 'Content calendars, captions and campaign ideas.',
    text: 'Write 5 Instagram captions for [product], aimed at [audience]. Use a [tone] voice. Open each one with a different hook, keep it under 40 words and end with a clear call to action.',
  },
  {
    name: 'Writing',
    about: 'Stories, articles and everyday copy.',
    text: 'Turn these rough notes into a clear article about [topic] for [reader]. Start with the main point, use short paragraphs with plain words, and keep my opinions as they are.\n\n[paste your notes]',
  },
  {
    name: 'Video',
    about: 'Storyboards, hooks and scripts.',
    text: 'Write a 30-second vertical video script about [topic]. Give me a hook for the first 3 seconds, then a shot-by-shot table with visuals, voiceover and on-screen text.',
  },
];

// Section informasi di landing page (hanya untuk tamu)
@Component({
  selector: 'app-home-info',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './home-info.component.html',
})
export class HomeInfo {
  product = signal('');
  audience = signal('');
  open = signal('Image');
  asked = signal<string[]>([]);
  // teks dipecah per [kurung] supaya bisa disorot
  categories = SAMPLES.map(c => ({ ...c, parts: c.text.split(/(\[[^\]]+\])/) }));

  ask(q: string) { this.asked.update(a => a.includes(q) ? a : [...a, q]); }
  answer(q: string) { return this.faqs.find(f => f.q === q)?.a; }

  faqs = [
    { q: 'Do I need an account?', a: 'You can browse, search and open prompts without one. Sign in to copy, save, like or post prompts.' },
    { q: 'Which AI tools can I use?', a: 'Prompts are tagged for ChatGPT, Claude or Gemini. ChatGPT and Claude open with the prompt filled in. For Gemini, the prompt is copied so you can paste it.' },
    { q: 'What do the [square brackets] mean?', a: 'They mark the parts you should replace with your own details, such as your product, topic or audience.' },
    { q: 'What languages are the prompts in?', a: 'Each prompt is marked as English or Indonesian.' },
    { q: 'Can I post my own prompt?', a: 'Yes. Sign in, then add a result image, a title, the prompt, its category, AI tools and language.' },
  ];
}