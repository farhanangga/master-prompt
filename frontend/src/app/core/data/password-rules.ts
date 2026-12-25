export const passwordRules = (p: string, username: string) => [
  { text: 'At least 8 characters', ok: p.length >= 8 },
  { text: 'Uppercase and lowercase letters', ok: /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { text: 'At least one number', ok: /\d/.test(p) },
  { text: 'At least one symbol, such as ! @ #', ok: /[^A-Za-z0-9\s]/.test(p) },
  { text: 'Does not contain your username', ok: !!p && (!username || !p.toLowerCase().includes(username)) },
];
