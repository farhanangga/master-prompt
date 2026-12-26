// Orang simulasi untuk mengisi daftar followers/following. Ganti dengan API saat backend sudah ada.
const FIRST = ['Andi', 'Budi', 'Citra', 'Dian', 'Eka', 'Fitri', 'Gilang', 'Hana', 'Indra', 'Joko', 'Kirana', 'Lestari', 'Mega', 'Nanda', 'Oki', 'Puspa', 'Rizky', 'Salsa', 'Tegar', 'Umi', 'Vina', 'Wahyu', 'Yusuf', 'Zahra'];
const LAST = ['Pratama', 'Saputra', 'Wijaya', 'Lestari', 'Kurnia', 'Hidayat', 'Permana', 'Anggraini', 'Santoso', 'Ramadhan', 'Maharani', 'Nugroho', 'Halim', 'Setiawan', 'Utami', 'Firmansyah', 'Gunawan', 'Puspita', 'Hakim', 'Susanti', 'Prakoso', 'Amalia', 'Siregar', 'Wibowo'];

// langkah 1 dan 5 membuat nama depan dan belakang tercampur
export const SIM_PEOPLE = FIRST.flatMap((_, l) => FIRST.map((first, f) => {
  const last = LAST[(f * 5 + l) % LAST.length];
  return { name: `${first} ${last}`, username: `${first}_${last}`.toLowerCase() };
}));

const BY_USERNAME = new Map(SIM_PEOPLE.map(p => [p.username, p]));
export const findSim = (username: string) => BY_USERNAME.get(username.toLowerCase());

/** kunci yang dipakai untuk follow: username dengan huruf awal besar */
export const followKey = (username: string) => username.charAt(0).toUpperCase() + username.slice(1);

/** daftar simulasi sebanyak count; seed membuat tiap profil punya susunan berbeda */
export function simList(seed: number, count: number, exclude: string) {
  const out: string[] = [];
  for (let i = 0; out.length < count && i < SIM_PEOPLE.length; i++) {
    const p = SIM_PEOPLE[(seed * 37 + i) % SIM_PEOPLE.length];
    if (p.username !== exclude) out.push(followKey(p.username));
  }
  return out;
}
