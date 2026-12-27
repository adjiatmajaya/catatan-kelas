# Catatan Kelas

Web app statis berbasis HTML, CSS, dan JavaScript murni untuk merangkum materi pelajaran dan informasi jam kosong (jamkos), lalu mengubahnya menjadi format pesan WhatsApp yang rapi dan siap kirim.

## Fitur

- **2 Mode Catatan:**
  - **Pelajaran Normal** — input tanggal, semester, mata pelajaran, nama guru, catatan kecil, materi, tugas, deadline, dan pembahasan di kelas.
  - **Jamkos** — input alasan guru tidak masuk dan tugas titipan (opsional).
- **Custom Combobox & Auto-Pair:** daftar **Mata Pelajaran** dan **Nama Guru** dapat dipilih dari dropdown yang menempel rapi di bawah kolom input atau diketik manual. Memilih guru otomatis mengisi mata pelajaran (dan sebaliknya jika hanya ada satu guru untuk mapel tersebut).
- **Sinkronisasi Data via Cloudflare Worker:** daftar guru dan mata pelajaran diambil dari Google Sheets (format CSV *read-only*) melalui *proxy* Cloudflare Worker, lengkap dengan tombol **Perbarui Data** dan cache lokal.
- **Live Preview WhatsApp & Auto-Kapital:** pratinjau pesan otomatis ter-update saat mengetik, memberi nomor rapi per baris, mengapitalkan huruf awal setiap poin (termasuk alasan jamkos dan catatan deadline), menandai lampiran foto papan tulis/catatan, serta menyembunyikan bagian deadline jika kolom tugas dibiarkan kosong.
- **Siap Bagikan ke WhatsApp:**
  - **Salin Format WA** & **Kirim ke WhatsApp** langsung dari browser.
- **Autosave Draft & Riwayat Lokal:** isian form dan semester terakhir otomatis tersimpan. Catatan yang disimpan ke riwayat memiliki filter (**Semua**, **Normal**, **Jamkos**), tombol **Muat**, **Hapus** per item, dan **Hapus Semua**.
- **Modal Panduan, Toast & Back to Top:** pop up panduan penggunaan untuk pemula, notifikasi toast halus di bagian bawah layar, dan tombol kembali ke atas halaman.
- **Responsif (Dark Mode):** tema *Midnight Navy & Teal* yang nyaman dibuka di desktop maupun HP.

## Struktur File

```text
catatan-kelas/
├── index.html   # Struktur halaman, navbar, hero header, form/preview WA, riwayat, modal panduan, dan footer
├── style.css    # Styling tema Midnight Navy & Teal, custom combobox, modal, toast, dan responsif HP
├── script.js    # Koneksi Cloudflare Worker, parser CSV, combobox auto-pair, format WA, autosave, dan riwayat
└── README.md    # Dokumentasi proyek
```

## Cara Pakai

1. Buka file `index.html` di browser (atau akses melalui GitHub Pages di `https://adjiatmajaya.github.io/catatan-kelas/`).
2. Pilih mode **Pelajaran Normal** atau **Jamkos** di bagian atas.
3. Pilih **Mata Pelajaran** dan **Nama Guru** dari daftar dropdown (atau ketik manual jika tidak ada). Klik **Perbarui Data** jika ingin memuat ulang daftar terbaru dari Spreadsheet.
4. Tulis poin penting satu baris per poin agar otomatis diberi nomor rapi dan berawalan huruf kapital di preview. Biarkan kolom **Ada Tugas?** kosong jika tidak ada tugas.
5. Centang opsi lampiran foto jika ada foto papan tulis/catatan yang akan dikirim menyusul di WhatsApp.
6. Klik **Salin Format WA** atau **Kirim ke WhatsApp**, lalu klik **Simpan ke Riwayat** bila ingin menyimpannya di browser.
7. Klik tombol **Panduan** di bagian kanan atas jika membutuhkan ringkasan langkah penggunaan.

## Teknologi

- **HTML5, CSS3, dan Vanilla JavaScript** (tanpa framework)
- **Font CDN:** Google Fonts (`Plus Jakarta Sans` dan `IBM Plex Mono`)
- **Cloudflare Workers:** proxy untuk mengambil data CSV dari Google Sheets
- **Web API:**
  - `fetch()` (pengambilan data CSV dari Cloudflare Worker)
  - `localStorage` (cache data guru, autosave draft, semester terakhir, dan riwayat)
  - Clipboard API (`navigator.clipboard.writeText`)
- **Ikon:** Inline SVG untuk ikon buku pada tombol **Panduan**

## Catatan Keamanan & Penyimpanan

- URL asli Google Sheets (bersifat *read-only* / CSV publik) disembunyikan di dalam Secret **Cloudflare Worker**, sehingga tidak tertulis di kode frontend.
- Semua input, draft, semester terakhir, cache daftar guru/mapel, dan riwayat catatan disimpan secara lokal di browser masing-masing pengguna menggunakan `localStorage` dengan key `catatanKelas_dataGuru`, `catatanKelas_draft`, `catatanKelas_history`, dan `catatanKelas_semester`.

## Kredit

Dibuat oleh **Muhamad Adji Atmajaya** — © 2026 Muhamad Adji Atmajaya | Graphic Design & Tech Enthusiast