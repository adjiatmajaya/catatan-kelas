# Catatan Kelas

Web app statis berbasis HTML, CSS, dan JavaScript murni untuk merangkum catatan kelas (jenjang **SD SMP SMA** maupun **Kuliah**) dan info kelas kosong/ditiadakan menjadi format pesan WhatsApp yang rapi dan siap kirim.

## Fitur

- **2 Pilihan Jenjang (Segmented Pill Switch):**
  - **SD SMP SMA** — terdiri dari sub-mode **Pelajaran Normal** dan **Jamkos**.
  - **Kuliah** — terdiri dari sub-mode **Perkuliahan Normal** dan **Kelas Ditiadakan**.
- **Mode SD SMP SMA:**
  - **Custom Combobox & Auto-Pair:** daftar **Mata Pelajaran** dan **Nama Guru** dapat dipilih dari dropdown atau diketik manual. Memilih guru otomatis mengisi mata pelajaran (dan sebaliknya jika hanya ada satu guru untuk mapel tersebut).
  - **Sinkronisasi Data via Cloudflare Worker:** daftar guru dan mata pelajaran diambil dari Google Sheets (CSV *read-only*) melalui *proxy* Cloudflare Worker, lengkap dengan tombol **Perbarui Data** dan cache lokal.
  - **Input Lengkap:** tanggal, semester, catatan kecil, opsi lampiran foto, materi, tugas, deadline tanggal, catatan kesepakatan, dan pembahasan di kelas; atau alasan guru tidak masuk & tugas titipan untuk mode **Jamkos**.
- **Mode Kuliah:**
  - **Input Khusus Perkuliahan:** tanggal, semester, pertemuan ke-, ruang/link kelas (opsional), mata kuliah, dan nama dosen (input teks manual).
  - **Perkuliahan Normal:** catatan penting, opsi lampiran foto papan tulis/kodingan, materi yang dibahas, tugas, deadline tanggal & jam (opsional), media/format pengumpulan (opsional), dan link penting (1 link per baris, opsional).
  - **Kelas Ditiadakan:** keterangan/alasan, jadwal pengganti (*reschedule* — otomatis tertulis *"Tidak ada kelas pengganti / Dianggap masuk"* jika dikosongkan), tugas pengganti (opsional), dan link modul (opsional).
- **Live Preview WhatsApp & Auto-Kapital:** pratinjau pesan otomatis ter-update saat mengetik, memberi penomoran/bullet rapi per baris, mengapitalkan huruf awal setiap poin serta teks keterangan penting, dan otomatis menyembunyikan bagian yang dikosongkan (seperti deadline, tugas, link penting, atau modul).
- **Siap Bagikan ke WhatsApp:**
  - **Salin Format WA** & **Kirim ke WhatsApp** langsung dari browser.
- **Autosave Draft & Riwayat Lokal:** isian form dan semester terakhir (sekolah & kuliah disimpan terpisah) tersimpan otomatis. Riwayat catatan dilengkapi filter (**Semua**, **SD SMP SMA**, **Kuliah**), penanda `[KULIAH]` / `[JAMKOS]` / `[DITIADAKAN]`, tombol **Muat**, **Hapus** per item, dan **Hapus Semua**.
- **Modal Panduan, Toast & Back to Top:** pop up panduan penggunaan, notifikasi toast di bagian bawah layar, dan tombol kembali ke atas halaman.
- **Responsif (Dark Mode):** tema *Midnight Navy & Teal* yang nyaman dibuka di desktop maupun HP.

## Struktur File

```text
catatan-kelas/
├── index.html   # Struktur halaman, navbar, switch jenjang/mode, form/preview WA, riwayat, modal panduan, dan footer
├── style.css    # Styling tema Midnight Navy & Teal, pill switch, custom combobox, modal, toast, dan responsif HP
├── script.js    # Koneksi Cloudflare Worker, parser CSV, combobox auto-pair, format WA sekolah/kuliah, autosave, dan riwayat
└── README.md    # Dokumentasi proyek
```

## Cara Pakai

1. Buka file `index.html` di browser (atau akses melalui GitHub Pages di `https://adjiatmajaya.github.io/catatan-kelas/`).
2. Pilih jenjang **SD SMP SMA** atau **Kuliah**, lalu pilih sub-mode yang sesuai (**Pelajaran Normal / Jamkos** atau **Perkuliahan Normal / Kelas Ditiadakan**).
3. Isi detail tanggal, semester, pengajar, dan mata pelajaran/matkul. Khusus jenjang **SD SMP SMA**, klik **Perbarui Data** jika ingin memuat ulang daftar guru & mapel terbaru dari Spreadsheet.
4. Tulis poin penting satu baris per poin agar otomatis rapi dan berawalan huruf kapital di preview. Kosongkan bagian opsional (tugas, deadline, link penting, atau reschedule) jika tidak diperlukan.
5. Centang opsi lampiran foto jika ada foto papan tulis/catatan/kodingan yang akan dikirim menyusul di WhatsApp.
6. Klik **Salin Format WA** atau **Kirim ke WhatsApp**, lalu klik **Simpan ke Riwayat** bila ingin menyimpannya di browser.
7. Klik tombol **Panduan** di bagian kanan atas jika membutuhkan ringkasan langkah penggunaan.

## Teknologi

- **HTML5, CSS3, dan Vanilla JavaScript** (tanpa framework)
- **Font CDN:** Google Fonts (`Plus Jakarta Sans` dan `IBM Plex Mono`)
- **Cloudflare Workers:** proxy untuk mengambil data CSV dari Google Sheets (khusus mode SD SMP SMA)
- **Web API:**
  - `fetch()` (pengambilan data CSV dari Cloudflare Worker)
  - `localStorage` (cache data guru, autosave draft, semester terakhir sekolah/kuliah, dan riwayat)
  - Clipboard API (`navigator.clipboard.writeText`)
- **Ikon:** Inline SVG untuk ikon buku pada tombol **Panduan**

## Catatan Keamanan & Penyimpanan

- URL asli Google Sheets (bersifat *read-only* / CSV publik) disembunyikan di dalam Secret **Cloudflare Worker**, sehingga tidak tertulis di kode frontend.
- Semua input, draft, semester terakhir, cache daftar guru/mapel, dan riwayat catatan disimpan secara lokal di browser masing-masing pengguna menggunakan `localStorage` dengan key `catatanKelas_dataGuru`, `catatanKelas_draft`, `catatanKelas_history`, `catatanKelas_semester`, dan `catatanKelas_semesterKuliah`.

## Kredit

Dibuat oleh **Muhamad Adji Atmajaya** — © 2026 Muhamad Adji Atmajaya | Graphic Design & Tech Enthusiast