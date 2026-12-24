import { Prompt } from '../models/prompt.model';

export type { Prompt };

export const CATEGORIES = ['All', 'Image', 'Coding', 'Marketing', 'Writing', 'Video'];

const SAMPLES = [
  ['Cinematic golden hour portrait', 'Image', 'Create a cinematic portrait in golden hour light, 85mm lens, soft bokeh background.'],
  ['Thorough code reviewer', 'Coding', 'Act as a senior developer. Review this code and list the issues from most to least important.'],
  ['30-day content calendar', 'Marketing', 'Build a 30-day content calendar for [product] targeting [audience].'],
  ['Short story with a twist', 'Writing', 'Write a 500-word short story about [theme] with an unexpected ending.'],
  ['Short video storyboard', 'Video', 'Create a 30-second video storyboard about [topic], including a 3-second opening hook.'],
];

export const AUTHORS = ['Raka', 'Nadia', 'Bimo', 'Sinta', 'Dewi', 'Arif', 'Putri', 'Yoga', 'Maya', 'Fajar'];

// Sample data: replace with real data or an API later
export const PROMPTS: Prompt[] = Array.from({ length: 120 }, (_, i) => {
  const [title, category, text] = SAMPLES[i % SAMPLES.length];
  return { id: i + 1, title: `${title} #${i + 1}`, category, text, author: AUTHORS[i % AUTHORS.length], likes: 20 + (i * 37) % 180, views: ((10 + (i * 53) % 90) / 10).toFixed(1) + 'k', image: 'example.png', tools: [['ChatGPT'], ['Claude'], ['Gemini'], ['ChatGPT', 'Claude']][i % 4], language: i % 7 < 4 ? 'English' : 'Indonesian', days: (119 - i) * 3 };
});
