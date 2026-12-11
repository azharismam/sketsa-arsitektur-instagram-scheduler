# Sketsa Arsitektur - Instagram Auto Posting

Penyediaan konten harian untuk akun `@sketsa.arsitektur` menggunakan Instagram Graph API.

## Format antrean

Simpan manifest konten di `queue/`. Setiap manifest memiliki format:

```json
{
  "type": "feed",
  "mediaUrl": "https://cdn.example.com/gambar.jpg",
  "caption": "Caption Instagram...",
  "scheduledDate": "2026-12-12"
}
```

Untuk Reels:

```json
{
  "type": "reels",
  "mediaUrl": "https://cdn.example.com/video.mp4",
  "caption": "Caption Reels...",
  "scheduledDate": "2026-12-12",
  "coverUrl": "https://cdn.example.com/cover.jpg",
  "shareToFeed": true
}
```

`mediaUrl` dan `coverUrl` wajib berupa URL publik yang dapat diakses Instagram tanpa login. `scheduledDate` memakai zona Asia/Jakarta.

## Setup Meta

1. Buka Meta for Developers dan buat aplikasi.
2. Tambahkan produk Instagram Graph API.
3. Hubungkan Facebook Page yang terhubung ke Instagram Professional account.
4. Buat Instagram API access token yang memiliki izin `instagram_business_basic`, `instagram_business_content_publish`, dan `pages_read_engagement`.
5. Catat Instagram Professional Account ID sebagai `IG_USER_ID`.

## Jalankan lokal

Salin `.env.example` menjadi `.env`, isi kredensial, lalu jalankan:

```bash
npm run validate
npm run post
```

## GitHub Actions

Workflow dijadwalkan pukul 12.00 WIB setiap hari. Tambahkan secrets berikut:

- `IG_USER_ID`
- `IG_ACCESS_TOKEN`

Repository GitHub harus **public** agar URL gambar/video dapat diambil Instagram. Workflow menghasilkan 7 manifest berisi 5 Reels slideshow dan 2 foto, dengan caption edukasi serta atribusi sumber Wikimedia Commons. Reels dibuat dari tiga foto vertikal dan membutuhkan `ffmpeg` (dipasang oleh workflow). Jalankan workflow pertama kali secara manual untuk membuat antrean dan memeriksa hasilnya.

Urutan eksekusi: sistem memilih manifest paling awal untuk tanggal hari ini, memvalidasi konten, membuat container media, menunggu Reels siap diproses, lalu mempublikasikan.

Setelah berhasil, manifest dipindahkan ke `published/<tanggal>-<nama-file>.json`. Perubahan ini dikomit kembali ke repository agar antrean tidak diposting ulang.
