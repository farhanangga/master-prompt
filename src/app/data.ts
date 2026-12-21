export interface Prompt { id: number; title: string; category: string; author: string; likes: number; views: string; text: string; image: string; }

export const CATEGORIES = ['Semua', 'Gambar', 'Coding', 'Marketing', 'Menulis', 'Video'];

const SAMPLES = [
  ['Potret sinematik golden hour', 'Gambar', 'Buat potret sinematik dengan cahaya golden hour, lensa 85mm, latar bokeh lembut.'],
  ['Code reviewer teliti', 'Coding', 'Bertindaklah sebagai senior developer. Review kode ini dan urutkan masalah dari yang paling penting.'],
  ['Kalender konten 30 hari', 'Marketing', 'Susun kalender konten 30 hari untuk [produk] dengan target [audiens].'],
  ['Cerpen dengan plot twist', 'Menulis', 'Tulis cerpen 500 kata tentang [tema] dengan akhir yang tidak terduga.'],
  ['Storyboard video pendek', 'Video', 'Buat storyboard video 30 detik tentang [topik], lengkap dengan hook 3 detik pertama.'],
];

// Data contoh: ganti dengan data asli / API nanti
export const PROMPTS: Prompt[] = Array.from({ length: 120 }, (_, i) => {
  const [title, category, text] = SAMPLES[i % SAMPLES.length];
  return { id: i + 1, title: `${title} #${i + 1}`, category, text, author: ['Raka', 'Nadia', 'Bimo', 'Sinta'][i % 4], likes: 20 + (i * 37) % 180, views: ((10 + (i * 53) % 90) / 10).toFixed(1) + 'k', image: 'example.png' };
});
