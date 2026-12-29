import { CardView } from '../models/prompt.model';

// Semua gambar dikirim sebagai JPG.
const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = 'white'; // area transparan atau kosong jadi putih di JPG
  g.fillRect(0, 0, w, h);
  return { c, g };
};

/** ubah file gambar menjadi JPG dengan sisi terpanjang maksimal `max` piksel */
export async function toJpeg(file: Blob, max = 1200) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const { c, g } = canvas(Math.max(1, Math.round(bmp.width * k)), Math.max(1, Math.round(bmp.height * k)));
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL('image/jpeg', .82);
}

/** skala tambahan agar seluruh gambar muat di dalam lingkaran */
export const circleFit = (w: number, h: number) => Math.max(w, h) / Math.hypot(w, h);

/** potong menjadi persegi 1:1, sama persis dengan yang terlihat di editor */
export async function cropSquare(src: string, view: CardView, size = 512) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const { naturalWidth: w, naturalHeight: h } = img;
  const { c, g } = canvas(size, size);
  const full = view.fit === 'contain';
  const k = full ? Math.min(size / w, size / h) * circleFit(w, h) : Math.max(size / w, size / h);
  const zoom = full ? 1 : view.zoom || 1;
  const x = full ? .5 : view.x / 100, y = full ? .5 : view.y / 100;
  // posisi mengikuti object-position, zoom mengikuti transform-origin di titik yang sama
  g.drawImage(img, x * (size - w * k * zoom), y * (size - h * k * zoom), w * k * zoom, h * k * zoom);
  return c.toDataURL('image/jpeg', .88);
}
