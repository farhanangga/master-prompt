# Struktur project

    src/
      main.ts                 titik awal aplikasi
      app/
        app.component.ts      kerangka: navbar, halaman, footer
        app.routes.ts         daftar alamat halaman
        core/
          models/             bentuk data (interface Prompt)
          data/               data prompt contoh
        layout/               navbar, footer
        pages/                home, search, about, auth, dashboard, profile, settings
        shared/
          components/         prompt-card, prompt-modal, dropdown, icon, typed
          directives/         animasi muncul
      styles.scss             hanya memanggil file di styles/
      styles/
        abstracts/            variabel
        base/                 gaya dasar, responsive (HP/tablet)
        layout/               navbar, footer
        components/           button, hero, search, card, modal
        pages/                gaya khusus halaman

## Mau ubah apa?
- Isi prompt: app/core/data/prompt.data.ts
- Posting prompt (drag and drop): app/pages/create/, data di app/core/services/prompt-store.service.ts
- Menu navbar: app/layout/navbar/
- Halaman baru: buat di app/pages/, lalu daftarkan di app/app.routes.ts
- Tampilan HP: styles/base/_responsive.scss
