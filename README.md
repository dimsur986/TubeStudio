# YouTube Growth Engine AI

Platform web untuk merencanakan, memproduksi, mengelola, dan menganalisis pertumbuhan channel YouTube menuju target monetisasi.
Semi-otomatis, personal creator, Bahasa Indonesia + English.

**Prinsip data jujur:** tidak ada data demo. Angka di UI berasal dari input Anda, impor CSV, atau YouTube API. Integrasi yang belum terhubung tampil sebagai "Configuration Required" dengan fallback manual - tidak ada hasil palsu.

## Cepat mulai
```bash
npm install
cp .env.example apps/api/.env      # isi minimal satu API key AI
npm run dev:api                    # http://localhost:8787
npm run dev:web                    # http://localhost:5173
npm test                           # unit test kalkulasi
```
Alur pertama: **Channel Intelligence** (buat channel) -> **Analytics > Data Harian** (isi angka) -> **Overview** muncul progres -> **Research** -> **Studio** -> **Production** -> **Calendar** -> **Publishing**.

## Status implementasi (jujur)
| Area | Status |
|---|---|
| 12 modul + navigasi, tema light/dark, responsif | Selesai |
| Kalkulasi target, rolling window 90/365, forecast 3 skenario, health score, skor performa | Selesai + unit test |
| Persistensi | Lokal (localStorage) + backup/restore, **plus Cloud sync Supabase** (snapshot workspace per pengguna, RLS, auto-push, rekonsiliasi). Tabel relasional 001 = model target server, belum dipakai web |
| AI (OpenAI / Anthropic / Gemini) | Adapter di backend, kontrak teruji lewat smoke test; **belum diuji dengan API key nyata** |
| YouTube Data API, OAuth, Analytics harian, upload | Kode lengkap; **belum diuji terhadap akun YouTube nyata** |
| Otomasi (Fase 5) | Scheduler harian, laporan mingguan, webhook n8n, notifikasi di app; **diuji terhadap Supabase tiruan**; pengumpulan analytics butuh OAuth nyata; belum diuji dengan Supabase/n8n sungguhan |
| Image/Video/TTS generation | Belum ada adapter; mode manual berlabel |
| Upload file biner ke Storage | Belum; aset berupa tautan/metadata |

## Struktur
`apps/web` (React+TS+Tailwind) - `apps/api` (Node/Express) - `packages/calc` (logika + test) - `packages/shared` (prompt AI) - `supabase/migrations` - `docs/`
