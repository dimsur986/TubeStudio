# Testing checklist
**Otomatis:** `npm test` (kalkulasi: rolling window, progres, proyeksi, skor, SRT, CSV, health). `npm run typecheck`. `npm run build`.

**Manual per fase**
- F1: buat channel; ubah target; isi data harian 3 hari -> Overview menghitung persen/sisa/perlu per hari; ganti tema & bahasa; refresh halaman -> data tetap; backup lalu restore.
- F2: Settings status provider = Connected; Generate Ideas; Save/Compare/Add to Studio; Shorts & Long-form generate (edit hasil); Script Optimizer; mode manual (salin prompt, tempel JSON).
- F3: Kirim ke Produksi; ubah tahap; edit scene; checklist; ekspor TXT/SRT/brief/prompt pack/PDF; kalender: tambah, drag ke tanggal lain, duplikat, 4 tampilan.
- F4: sinkron channel publik (Data API key); OAuth connect; sinkron Analytics 90 hari; impor CSV video & harian; Top 10 / Underperforming; Monetization Tracker; AI Advisor (data kosong -> menyebut data kurang).
- F4b: Cloud sync - daftar/masuk, edit data, tunggu status `synced`, buka di perangkat lain -> data sama; edit di dua perangkat -> muncul pilihan cloud/lokal.
- F5: webhook tanpa secret -> 401; `notify`/`calendar_draft` muncul di lonceng/kalender setelah sinkron; `run_analytics` (OAuth tersambung) mengisi Data Harian bersumber youtube_api; laporan mingguan muncul di Analytics > Pola & Laporan; scheduler: set `AUTOMATION_ENABLED=true` dan `CRON_HOUR_UTC` ke jam terdekat.
- Data ganda: isi hari yang sama manual lalu via API -> Overview memakai satu nilai per tanggal (API > CSV > manual).
- Keamanan: tanpa token -> 401; upload tanpa `approved` -> 400; tidak ada API key/token YouTube di localStorage/network browser.
