# API Backend (REST, base `http://localhost:8787`)
Jika `APP_API_TOKEN` diset: header `Authorization: Bearer <token>` wajib (kecuali `/api/health` dan OAuth callback).

| Method | Path | Keterangan |
|---|---|---|
| GET | `/api/health` | `{ok:true}` |
| GET | `/api/status` | Provider AI terkonfigurasi + status YouTube (`apiKey`, `oauthConfigured`, `connected`) |
| POST | `/api/ai` | Body `{task, provider, input}`. `task`: `ideas, research_summary, shorts_script, longform_script, optimize_script, content_analysis, growth_advice, growth_plan`. Respons: `{data, text}` (task JSON) atau `{text}`. 412 bila provider belum dikonfigurasi, 400 bila input tidak valid |
| GET | `/api/youtube/oauth/url` | URL consent Google |
| GET | `/api/youtube/oauth/callback` | Menukar kode, menyimpan token terenkripsi, redirect ke web |
| POST | `/api/youtube/disconnect` | Menghapus token |
| GET | `/api/youtube/channel?id=UC...` atau `?mine=true` | Info channel + <=50 video terbaru (statistik). Tipe short/long = perkiraan dari durasi (<=180 dtk) |
| GET | `/api/youtube/analytics/daily?start&end` | Baris harian `{date, shortsViews, longViews, watchHours, subscribersNet}` (OAuth) |
| POST | `/api/automation/run` | Body `{job:'analytics' atau 'weekly'}`; menjalankan job sekali (412 bila belum dikonfigurasi) |
| POST | `/api/hooks/n8n` | Header `x-webhook-secret`. Body: `{action:'run_analytics'}`, `{action:'weekly_report'}`, `{action:'notify',message}`, `{action:'calendar_draft',title,date:'YYYY-MM-DD',type?}`. Tidak bisa mempublikasikan |
| POST | `/api/youtube/upload` | multipart: `video`, `thumbnail?`, `meta` (JSON: title, description, tags, visibility, publishAt?, playlistId?, synthetic?, madeForKids?, **approved:true wajib**) |

Validasi input memakai zod; error dikembalikan sebagai `{error}`; setiap panggilan AI/upload/OAuth dicatat ke log server (audit).
Menambah provider AI: implementasikan `AIProvider` di `apps/api/src/providers.ts` dan daftarkan di `providers`.
