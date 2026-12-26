import { AUTHORS, PROMPTS } from './prompt.data';
import { SIM_PEOPLE, findSim } from './people';

// Data demo: ganti dengan API saat backend sudah ada
export interface User { name: string; username: string; bio: string; location: string; website: string; joined: string; photo: string; }

// username yang bentrok dengan nama halaman tidak boleh dipakai
export const RESERVED = ['dashboard', 'create', 'edit', 'profile', 'settings', 'search', 'results', 'about', 'signin', 'signup', 'forgot-password', ...AUTHORS.slice(1).map(a => a.toLowerCase()), ...SIM_PEOPLE.map(p => p.username)];
export const MY_FOLLOWERS = 128;

/** penulis contoh atau orang simulasi */
export const findAuthor = (username: string) => AUTHORS.slice(1).find(a => a.toLowerCase() === username.toLowerCase())
  ?? (findSim(username) ? username.charAt(0).toUpperCase() + username.slice(1).toLowerCase() : undefined);

export const authorInfo = (key: string) => {
  const sim = findSim(key);
  const i = AUTHORS.indexOf(key);
  const n = key.split('').reduce((sum, c) => sum + c.charCodeAt(0), 0);
  return {
    name: sim?.name ?? key, username: key.toLowerCase(), bio: 'I share prompts that I use in my daily work.', location: 'Indonesia', website: '', joined: 'January 2026',
    followers: sim ? 10 + n % 190 : PROMPTS.filter(p => p.author === key).reduce((sum, p) => sum + p.likes, 0) % 500 + 40,
    following: sim ? 5 + n % 55 : 12 + i * 7,
    seed: n,
  };
};
