# Prompt Master

Platform untuk menemukan, menggunakan, dan membagikan prompt AI (ChatGPT, Claude, Gemini). Dikembangkan oleh **Kawan Group IT Solution**.

![Angular](https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Go](https://img.shields.io/badge/Go-1.23+-00ADD8?logo=go&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)

## Daftar Isi

- [Fitur](#fitur)
- [Teknologi](#teknologi)
- [Arsitektur](#arsitektur)
- [Struktur Proyek](#struktur-proyek)
- [Menjalankan Secara Lokal](#menjalankan-secara-lokal)
- [Konfigurasi](#konfigurasi)
- [Halaman Aplikasi](#halaman-aplikasi)
- [Referensi API](#referensi-api)
- [Database](#database)
- [Penyimpanan Gambar](#penyimpanan-gambar)
- [Keamanan](#keamanan)
- [Deployment](#deployment)
- [Panduan Pengembangan](#panduan-pengembangan)
- [Pemecahan Masalah](#pemecahan-masalah)
- [Keterbatasan](#keterbatasan)

## Fitur

**Prompt**
- Membuat, mengubah, mengarsipkan, dan menghapus prompt beserta gambar.
- Kategori: Image, Coding, Marketing, Writing, Video, Other.
- Bahasa: English dan Indonesian. Hingga 5 tag per prompt.
- Salin prompt, unduh gambar, bagikan, dan buka di ChatGPT, Claude, atau Gemini.
- Pengaturan tampilan gambar pada kartu (*cover* atau *contain*).

**Interaksi**
- Like, simpan, komentar beserta balasan, dan follow pengguna.
- Hitungan view: satu penonton sekali per 24 jam, pemilik tidak dihitung.

**Akun**
- Daftar dengan kode verifikasi email, masuk, reset password, serta ganti email dan password.
- Profil publik di `/{username}` dengan pengaturan privasi daftar Saved dan Liked.
- Tema terang, gelap, atau mengikuti sistem.
- Akun demo yang datanya hanya tersimpan di browser.

## Teknologi

| Lapisan | Teknologi |
|---|---|
| Frontend | Angular 22 (standalone component, signals), TypeScript 6, SCSS |
| Backend | Go (`net/http`), `pgx/v5`, `bcrypt` |
| Database | PostgreSQL |
| Penyimpanan | Disk lokal atau Supabase Storage |
| Email | SMTP |
| Deployment | Vercel |

## Arsitektur

```mermaid
flowchart LR
    B[Browser<br/>Angular] -->|/api| P[Proxy dev /<br/>rewrite Vercel]
    P --> A[API Go]
    A --> D[(PostgreSQL)]
    A --> S[(Disk atau<br/>Supabase Storage)]
    A --> M[Server SMTP]
```

Frontend selalu memanggil API lewat path relatif `/api`. Saat pengembangan, `proxy.conf.json` meneruskannya ke `localhost:8080`. Di production, `vercel.json` meneruskannya ke deployment backend.

## Struktur Proyek

```text
.
├── backend/
│   ├── main.go              # Titik masuk API (dipakai `go run .`)
│   ├── middleware.go        # Cek Origin (CSRF) dan rate limit
│   ├── cmd/
│   │   ├── api/             # Salinan main.go dan middleware.go
│   │   └── rename-images/   # Skrip migrasi gambar lama
│   ├── internal/
│   │   ├── auth/            # Registrasi, login, sesi, kode verifikasi
│   │   ├── comment/         # Komentar dan balasan
│   │   ├── config/          # Pembacaan environment dan .env
│   │   ├── database/        # Koneksi dan schema.sql
│   │   ├── httpx/           # Utilitas request/response
│   │   ├── mailer/          # Email kode verifikasi
│   │   ├── post/            # Prompt, like, save, view
│   │   ├── upload/          # Unggah dan penyimpanan gambar
│   │   └── user/            # Profil dan follow
│   ├── supabase.sql         # Setup database dan bucket Supabase
│   └── docker-compose.yml   # PostgreSQL lokal
└── frontend/
    ├── public/              # Aset statis
    └── src/
        ├── app/
        │   ├── core/        # Data contoh, guard, model, service
        │   ├── layout/      # Navbar, sidebar, footer
        │   ├── pages/       # Halaman aplikasi
        │   └── shared/      # Komponen dan directive bersama
        └── styles/          # SCSS: abstracts, base, layout, components, pages
```

## Menjalankan Secara Lokal

### Prasyarat

- [Node.js](https://nodejs.org) `^22.22.3`, `^24.15.0`, atau `>=26`
- [Go](https://go.dev/dl/) 1.23 atau lebih baru
- PostgreSQL, atau [Docker](https://www.docker.com/) untuk menjalankannya

### 1. Database

```bash
cd backend
docker compose up -d
```

> **Perhatikan port:** Docker Compose membuka PostgreSQL di port **5433**, sedangkan `.env.example` memakai **5432**. Jika memakai Docker, ubah port di `DATABASE_URL` menjadi 5433.

Tanpa Docker, buat database bernama `masterprompt` di PostgreSQL Anda.

### 2. Backend

```bash
# masih di folder backend
cp .env.example .env      # PowerShell: copy .env.example .env
go mod download
go run .
```

Isi `DATABASE_URL` di `.env`, misalnya untuk Docker:

```env
DATABASE_URL=postgres://postgres:postgres@localhost:5433/masterprompt?sslmode=disable
```

Tabel dibuat otomatis saat server dijalankan. Periksa kesehatan API:

```bash
curl http://localhost:8080/api/health
# {"status":"ok"}
```

### 3. Frontend

Buka terminal baru:

```bash
cd frontend
npm ci
npm start
```

Buka <http://localhost:4200>.

### 4. Membuat akun

Selama `SMTP_HOST` kosong, kode verifikasi **dicetak di terminal backend**. Untuk sekadar mencoba tampilan, klik **Use demo account** di halaman masuk.

## Konfigurasi

Backend membaca environment variable, lalu file `backend/.env`. Variabel yang sudah ada di sistem tidak ditimpa.

| Variabel | Default | Keterangan |
|---|---|---|
| `APP_ENV` | (kosong) | `production` mengaktifkan cookie `Secure` dan mewajibkan SMTP |
| `PORT` | `8080` | Port API |
| `DATABASE_URL` | PostgreSQL lokal, port 5432 | Connection string |
| `ALLOWED_ORIGINS` | `http://localhost:4200` | Origin frontend yang diizinkan, dipisah koma tanpa spasi |
| `UPLOAD_DIR` | `uploads` | Folder gambar jika tidak memakai Supabase |
| `SMTP_HOST` | (kosong) | Wajib di production |
| `SMTP_PORT` | `587` | Port SMTP |
| `SMTP_USER`, `SMTP_PASS` | (kosong) | Kredensial SMTP |
| `SMTP_FROM` | nilai `SMTP_USER` | Alamat pengirim |
| `MAIL_LOGO_URL` | (kosong) | Opsional, URL publik logo pada email |
| `SUPABASE_URL` | (kosong) | URL proyek Supabase |
| `SUPABASE_SECRET_KEY` | (kosong) | Secret key Supabase |

> **Jangan pernah meng-commit `.env`.** Jika kredensial pernah terbagikan, segera ganti (*rotate*).

## Halaman Aplikasi

| Path | Halaman | Akses |
|---|---|---|
| `/` | Beranda | Tamu |
| `/signin`, `/signup`, `/forgot-password` | Autentikasi | Tamu |
| `/search`, `/results`, `/about` | Pencarian, hasil, tentang | Publik |
| `/dashboard/:author/:id` | Detail prompt | Publik |
| `/:username` | Profil publik | Publik |
| `/dashboard` | Dashboard | Login |
| `/create`, `/edit/:id` | Buat dan ubah prompt | Login |
| `/profile` | Profil sendiri | Login |
| `/settings/*` | Profil, email, password, tampilan, arsip | Login |

## Referensi API

Semua endpoint berawalan `/api`. Body dikirim sebagai JSON (maksimal 64 KB), kecuali unggah gambar. Autentikasi memakai cookie sesi `mp_session`.

Format error:

```json
{ "error": "Sign in first." }
```

🔒 = wajib login

### Autentikasi

| Method | Endpoint | Body |
|---|---|---|
| POST | `/auth/send-code` | `email`, `purpose` (`signup`, `reset`, `change_email`) |
| POST | `/auth/register` | `email`, `password`, `name`, `username`, `code` |
| POST | `/auth/login` | `email`, `password` |
| POST | `/auth/logout` | |
| POST | `/auth/reset-password` | `email`, `password`, `code` |
| POST 🔒 | `/auth/change-email` | `email`, `password`, `code` |
| POST 🔒 | `/auth/change-password` | `current`, `password` |

### Pengguna

| Method | Endpoint | Keterangan |
|---|---|---|
| GET 🔒 | `/me` | Profil sendiri, termasuk email |
| PATCH 🔒 | `/me` | `name`, `username`, `bio`, `location`, `website`, `photo`, `showSaved`, `showLiked` |
| GET | `/users/{username}` | Profil publik |
| GET | `/users/{username}/followers` | `?offset=`, maksimal 50 per halaman |
| GET | `/users/{username}/following` | Sama seperti di atas |
| PUT, DELETE 🔒 | `/users/{username}/follow` | Follow dan unfollow |

### Prompt

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/posts` | Daftar prompt |
| POST 🔒 | `/posts` | Buat prompt |
| GET | `/posts/{id}` | Detail |
| PUT, DELETE 🔒 | `/posts/{id}` | Ubah atau hapus milik sendiri |
| PUT, DELETE 🔒 | `/posts/{id}/like` | Like |
| PUT, DELETE 🔒 | `/posts/{id}/save` | Simpan |
| PUT, DELETE 🔒 | `/posts/{id}/archive` | Arsipkan atau pulihkan |
| POST | `/posts/{id}/view` | Catat view |

Parameter `GET /posts`:

| Parameter | Keterangan |
|---|---|
| `q` | Cari di judul, deskripsi, isi, dan tag |
| `category`, `language`, `tool`, `author` | Filter |
| `sort=popular` | Urut berdasarkan like lalu view (default: terbaru) |
| `list` | `liked`, `saved`, atau `archived` |
| `limit`, `offset` | Paginasi (default 20, maksimal 50) |

Contoh body membuat prompt:

```json
{
  "title": "Foto produk sinematik",
  "description": "Untuk katalog toko daring",
  "text": "A cinematic photo of [product] on [surface]...",
  "category": "Image",
  "language": "English",
  "tools": ["ChatGPT", "Gemini"],
  "tags": ["produk", "foto"],
  "image": "/api/uploads/tmp-<id>.jpg",
  "view": { "fit": "cover", "x": 50, "y": 50 }
}
```

Nilai `image` didapat dari endpoint unggah.

### Komentar

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/posts/{id}/comments` | Daftar komentar |
| POST 🔒 | `/posts/{id}/comments` | `text`, `parent` (opsional, untuk balasan) |
| DELETE 🔒 | `/comments/{id}` | Hapus komentar sendiri beserta balasannya |

### Berkas dan Status

| Method | Endpoint | Keterangan |
|---|---|---|
| POST 🔒 | `/uploads` | `multipart/form-data`, field `file`, JPG maksimal 10 MB |
| GET | `/uploads/{name}`, `/uploads/{kind}/{name}` | Ambil gambar |
| GET | `/health` | Status server |

### Aturan Validasi

| Data | Aturan |
|---|---|
| Username | 3–20 karakter: huruf kecil, angka, `_`; sebagian nama dicadangkan |
| Password | 8 karakter atau lebih (maksimal 72 byte), huruf besar, huruf kecil, angka, simbol, tidak memuat username |
| Nama | Maksimal 60 karakter |
| Bio / lokasi / website | 160 / 80 / 200 karakter |
| Judul / deskripsi / isi prompt | 80 / 300 / 4000 karakter |
| Tag | Maksimal 5, masing-masing 24 karakter |
| Komentar | 1000 karakter |

## Database

Skema ada di `backend/internal/database/schema.sql`.

```mermaid
erDiagram
    users ||--o{ sessions : memiliki
    users ||--o{ posts : membuat
    users ||--o{ comments : menulis
    users ||--o{ likes : memberi
    users ||--o{ saves : menyimpan
    users ||--o{ follows : mengikuti
    posts ||--o{ comments : memiliki
    posts ||--o{ likes : menerima
    posts ||--o{ saves : disimpan
    posts ||--o{ post_views : dilihat
    comments ||--o{ comments : dibalas
```

Tabel `codes` menyimpan kode verifikasi dan tidak berelasi dengan tabel lain.

`schema.sql` hanya membuat tabel yang belum ada. Perubahan pada tabel yang sudah ada memerlukan migrasi manual.

## Penyimpanan Gambar

1. Frontend mengubah gambar menjadi JPG sebelum diunggah.
2. Server menyimpannya sementara sebagai `tmp-{acak}.jpg`.
3. Setelah data tersimpan, berkas diberi nama tetap:
   - `posts/{idPost}-{judul}.jpg`
   - `profiles/{idUser}-{username}.jpg`

Jika `SUPABASE_URL` dan `SUPABASE_SECRET_KEY` terisi, gambar disimpan di bucket privat `postPrompt` dan `profilePicture`. Jika tidak, disimpan di `UPLOAD_DIR`.

Untuk menyesuaikan gambar lama dengan penamaan ini:

```bash
cd backend
go run ./cmd/rename-images
```

Skrip ini membaca berkas sumber dari `UPLOAD_DIR`, tidak menghapus berkas lama, dan tidak mendukung konversi WebP.

## Keamanan

- Password di-hash dengan bcrypt.
- Token sesi dan kode verifikasi disimpan dalam bentuk hash SHA-256.
- Cookie sesi `HttpOnly` dan `SameSite=Lax`, berlaku 30 hari.
- Request pengubah data dari Origin yang tidak diizinkan ditolak.
- Endpoint autentikasi (kecuali logout) dibatasi 20 request per menit per IP.
- Kode verifikasi 6 digit, berlaku 10 menit, maksimal 5 percobaan, kirim ulang setelah 60 detik.
- Ganti atau reset password mengakhiri semua sesi lama.
- Permintaan reset untuk email yang tidak terdaftar mendapat jawaban sukses yang sama.

## Deployment

Frontend dan backend di-deploy sebagai **dua proyek Vercel** terpisah.

### Backend

1. Siapkan proyek Supabase, lalu jalankan `backend/supabase.sql` di **SQL Editor**. Skrip ini membuat tabel, mengaktifkan RLS, dan membuat bucket.
2. Buat proyek Vercel dengan *Root Directory* `backend`.
3. Isi environment variable:
   - `APP_ENV=production`
   - `DATABASE_URL`
   - `ALLOWED_ORIGINS` (domain **frontend**)
   - `SMTP_*`
   - `SUPABASE_URL` dan `SUPABASE_SECRET_KEY` (wajib di Vercel karena disk tidak permanen)
4. Deploy, lalu periksa `https://<domain-backend>/api/health`.

### Frontend

1. Di `frontend/vercel.json`, ganti tujuan rewrite `/api` dengan domain backend Anda.
2. Buat proyek Vercel dengan *Root Directory* `frontend`.
3. Deploy. Perintah build `npm run build`, hasilnya di `dist/frontend/browser`.

Proses build memerlukan akses internet untuk mengambil Google Fonts.

### Server Sendiri

Sajikan `dist/frontend/browser` sebagai berkas statis, arahkan rute yang tidak dikenal ke `index.csr.html`, dan teruskan `/api` ke backend melalui *reverse proxy*. Gunakan HTTPS.

Perhatikan bahwa dengan `APP_ENV` selain `production`, API hanya mendengarkan di `127.0.0.1`. Di belakang *reverse proxy*, penentuan IP untuk rate limit juga perlu disesuaikan.

## Panduan Pengembangan

| Perintah (folder `frontend`) | Fungsi |
|---|---|
| `npm start` | Server pengembangan dengan proxy API |
| `npm run build` | Build production |
| `npm run watch` | Build development berkelanjutan |

| Perintah (folder `backend`) | Fungsi |
|---|---|
| `go run .` | Menjalankan API |
| `go build ./...` | Memeriksa kompilasi |
| `go vet ./...` | Analisis statis |

**Konvensi**
- Ikuti `frontend/AGENTS.md` untuk praktik Angular, TypeScript, dan aksesibilitas.
- Format kode mengikuti `.prettierrc` dan `.editorconfig`.
- Halaman baru dibuat di `app/pages/` dan didaftarkan di `app.routes.ts`, **di atas** rute `:username`. Tambahkan juga ke daftar rute di `app.routes.server.ts` dan ke nama yang dicadangkan untuk username.
- `backend/main.go` dan `middleware.go` memiliki salinan di `cmd/api/`. Ubah keduanya agar tetap sama.

## Pemecahan Masalah

| Gejala | Solusi |
|---|---|
| `database: ... connection refused` | Pastikan PostgreSQL berjalan dan port di `DATABASE_URL` benar (Docker: 5433) |
| `The server cannot be reached` | Pastikan backend berjalan di port 8080 |
| `Origin not allowed` | Tambahkan URL frontend ke `ALLOWED_ORIGINS` |
| Kode verifikasi tidak masuk | Saat development lihat terminal backend; di production periksa `SMTP_*` |
| `SMTP_HOST wajib diisi di production` | Isi konfigurasi SMTP |
| `Too many attempts` | Tunggu satu menit |

## Keterbatasan

- Belum ada berkas pengujian otomatis (frontend maupun backend).
- Rate limit disimpan di memori, sehingga tidak dibagi antar *instance serverless*.
- Sebagian filter dan pengurutan dilakukan di browser setelah mengambil daftar prompt (hingga 2000 data).
- Gambar sementara dari unggahan yang tidak disimpan tidak dibersihkan otomatis.
- Skrip `serve:ssr:frontend` tidak dipakai pada konfigurasi saat ini (`outputMode: static`).

---

© Kawan Group IT Solution
