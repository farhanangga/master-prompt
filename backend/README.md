# Backend Master Prompt (Go + PostgreSQL)

## Menjalankan (PowerShell)
Butuh Go 1.23+ dan PostgreSQL (atau Docker Desktop).

    cd backend
    docker compose up -d        # lewati jika PostgreSQL sudah terpasang
    copy .env.example .env      # sesuaikan DATABASE_URL bila perlu
    go mod tidy
    go run .

Tanpa Docker: buat database `masterprompt`, lalu isi DATABASE_URL di `.env`.
Tabel dibuat otomatis. Cek http://localhost:8080/api/health

Frontend:

    cd ..\frontend
    ng serve -o --proxy-config proxy.conf.json

Kode verifikasi tampil di terminal backend selama SMTP_HOST kosong.

## Endpoint (awalan /api)
| Endpoint | Body / keterangan |
|---|---|
| POST /auth/send-code | email, purpose: signup, reset, change_email |
| POST /auth/register | email, password, name, username, code |
| POST /auth/login | email, password |
| POST /auth/logout | |
| POST /auth/reset-password | email, password, code |
| POST /auth/change-email | email, password, code |
| POST /auth/change-password | current, password |
| GET, PATCH /me | name, username, bio, location, website, photo, showSaved, showLiked |
| GET /users/{username} | juga /followers dan /following (?offset=) |
| PUT, DELETE /users/{username}/follow | |
| GET /posts | q, category, tool, language, author, sort=popular, list=liked/saved/archived, limit, offset |
| POST /posts, GET/PUT/DELETE /posts/{id} | title, description, text, category, language, tools, tags, image, view |
| PUT, DELETE /posts/{id}/like, /save, /archive | |
| POST /posts/{id}/view | |
| GET, POST /posts/{id}/comments | text, parent |
| DELETE /comments/{id} | |
| POST /uploads | multipart, field `file` (JPG); hasil `url` untuk image/photo |

## Nama file gambar
`uploads/posts/{idPost}-{judul}.jpg` dan `uploads/profiles/{idUser}-{username}.jpg`.
Untuk mengubah gambar lama ke aturan ini (sekali saja): `go run ./cmd/rename-images`

## Sebelum production
- Set APP_ENV=production (cookie Secure), isi SMTP, dan ALLOWED_ORIGINS dengan domain Anda. Wajib HTTPS.
- Frontend dan /api sebaiknya satu domain (rewrite/reverse proxy).
- Folder uploads harus di disk permanen.
- Rate limit memakai IP koneksi; di belakang reverse proxy perlu disesuaikan (juga hitungan view tamu).
- Perubahan tabel berikutnya memerlukan migrasi; schema.sql hanya membuat tabel yang belum ada.
