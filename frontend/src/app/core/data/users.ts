import { AUTHORS, PROMPTS } from './prompt.data';

// Data demo: ganti dengan API saat backend sudah ada
export interface User { name: string; username: string; bio: string; location: string; website: string; joined: string; photo: string; }

// username yang bentrok dengan nama halaman tidak boleh dipakai
export const RESERVED = ['dashboard', 'create', 'edit', 'profile', 'settings', 'search', 'results', 'about', 'signin', 'signup', 'forgot-password', ...AUTHORS.slice(1).map(a => a.toLowerCase())];
export const MY_FOLLOWERS = 128;

export const findAuthor = (username: string) => AUTHORS.slice(1).find(a => a.toLowerCase() === username.toLowerCase());

export const authorInfo = (name: string) => {
  const i = AUTHORS.indexOf(name);
  return {
    name, username: name.toLowerCase(), bio: 'I share prompts that I use in my daily work.', location: 'Indonesia', website: '', joined: 'January 2026',
    followers: PROMPTS.filter(p => p.author === name).reduce((n, p) => n + p.likes, 0) % 500 + 40,
    following: 12 + i * 7,
  };
};
