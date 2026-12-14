# Setup, Environment, Deployment

## 1. Prasyarat
Node.js 20+, npm 10+. Opsional: akun Supabase, Google Cloud project (YouTube), n8n.

## 2. Menjalankan lokal
1. `npm install` di root.
2. `cp .env.example apps/api/.env` lalu isi variabel (lihat komentar di file). Minimal satu `*_API_KEY` AI.
3. Terminal 1: `npm run dev:api`. Terminal 2: `npm run dev:web`.
4. Settings & Integrations -> "Cek ulang" harus menampilkan provider yang Anda isi sebagai Connected.
5. Jika `APP_API_TOKEN` diisi, masukkan nilai yang sama di Settings > API token.

## 3. YouTube (Google Cloud)
1. Buat project, aktifkan **YouTube Data API v3** dan **YouTube Analytics API**.
2. API key -> `YOUTUBE_API_KEY` (statistik publik channel/video).
3. OAuth consent screen + OAuth client (Web). Redirect URI: `http://localhost:8787/api/youtube/oauth/callback` (ganti untuk produksi).
4. Isi `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, dan `TOKEN_ENC_KEY` (passphrase acak panjang).
5. Settings > "Hubungkan YouTube". Token disimpan **terenkripsi (AES-256-GCM) di server** (`apps/api/data/`), tidak pernah ke browser.
6. Catatan: upload dari project OAuth yang belum diaudit Google dapat dibatasi ke visibilitas private; periksa kebijakan terbaru YouTube API Services. Analytics `creatorContentType` dipakai untuk memisah Shorts/long-form - verifikasi hasil dengan YouTube Studio.

## 4. Supabase (sync multi-perangkat)
1. Buat project Supabase. Di SQL Editor jalankan `supabase/migrations/001_schema.sql` lalu `002_app_snapshots.sql`.
2. Authentication > Providers: aktifkan Email (nonaktifkan "Confirm email" bila ingin langsung masuk).
3. Di web app: Settings > **Cloud sync** -> isi Supabase URL + anon key (Project Settings > API), lalu Daftar/Masuk.
4. Perilaku: perubahan di-push otomatis 3 detik setelah edit; saat app dibuka atau tab kembali aktif, app mengecek cloud. Jika cloud lebih baru dan perangkat ini tidak punya perubahan belum-terkirim, data cloud dipakai otomatis; jika keduanya berubah, Anda diminta memilih (cloud atau lokal). Satu workspace = satu baris `app_snapshots` per pengguna (RLS). Pengaturan perangkat (URL backend, token, kunci Supabase) tidak ikut tersinkron.
5. **Catatan desain:** web app menyimpan workspace sebagai satu snapshot JSON. 21 tabel relasional di migrasi 001 adalah model target untuk pelaporan sisi server dan belum dibaca/ditulis web app. Jangan memasukkan secret ke workspace.
6. Storage file biner (bucket) belum dihubungkan; aset tetap berupa tautan.

## 5. Otomasi (Fase 5) - mode satu pemilik
Backend memakai **service role key** (hanya server) untuk membaca/menulis snapshot milik Anda.
1. Isi di `apps/api/.env`: `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `AUTOMATION_USER_ID` (Supabase > Authentication > Users > UUID), `AUTOMATION_CHANNEL_ID` (ID workspace channel, tertera di kartu channel pada Channel Intelligence). OAuth YouTube harus sudah terhubung (bagian 3).
2. Lakukan Cloud sync sekali dari web app agar baris snapshot ada.
3. `AUTOMATION_ENABLED=true` -> scheduler bawaan jalan tiap hari pada `CRON_HOUR_UTC` (bawaan 01:00 UTC): menarik analytics 14 hari terakhir (Shorts/long-form dipisah) + snapshot subscriber; tiap Senin membuat laporan mingguan. Hasil masuk ke cloud; web app menampilkannya di lonceng notifikasi dan Analytics > Pola & Laporan setelah sinkron (kembali ke tab / "Cek cloud").
4. Manual: Settings > Otomasi backend, atau `POST /api/automation/run {"job":"analytics"|"weekly"}`.
5. **n8n:** isi `N8N_WEBHOOK_SECRET`; di n8n pakai node HTTP Request ke `POST /api/hooks/n8n` dengan header `x-webhook-secret`. Aksi: `run_analytics`, `weekly_report`, `notify {message}`, `calendar_draft {title,date,type}`. Webhook hanya membuat draft/notifikasi/menjalankan job dan **tidak pernah mempublikasikan video**; upload tetap lewat persetujuan manual di Publishing Center.
6. Scheduler di dalam proses API hanya jalan bila server hidup terus (hindari hosting yang tidur). Alternatif: matikan `AUTOMATION_ENABLED` dan jadwalkan n8n/cron eksternal memanggil webhook.
7. Konflik: bila Anda mengedit di web tepat saat job berjalan, versi yang terakhir menulis menang (snapshot utuh). Sinkron berikutnya memunculkan pilihan bila ada perbedaan.

## 6. Deployment
- **Web:** `npm run build` -> `apps/web/dist` (static, HashRouter) ke GitHub Pages/Netlify/Vercel. Set `VITE_API_BASE` ke URL backend publik saat build.
- **API:** deploy `apps/api` ke Render/Railway/Fly/VPS: `npm ci && npx tsx src/index.ts`, set env, set `WEB_ORIGIN` ke domain web, pasang HTTPS, set `APP_API_TOKEN`. Volume persisten untuk `apps/api/data` bila memakai OAuth. Naikkan batas body/upload sesuai proxy (upload video diproses di memori, maks 256 MB).
- Perbarui `GOOGLE_REDIRECT_URI` dan Authorized redirect URI di Google Cloud ke domain API.
