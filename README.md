# PESANTREN OS — Integrated Pesantren Management System

Sistem manajemen pesantren terpadu berbasis **Modular Monolith** (*mobile-first* PWA) dengan React, TypeScript, Vite, Tailwind CSS, dan Supabase (PostgreSQL + Auth + Private Storage + Row Level Security).

## Modul Aplikasi (M01–M10)
- **M01 Dashboard**: Ringkasan statistik, tugas aktif, notifikasi, dan audit log.
- **M02 Administrasi & Persuratan**: Surat masuk/keluar, nomor surat otomatis, arsip privat, persetujuan, dan cetak PDF.
- **M03 Program Kerja & Kegiatan**: Program tahunan/bulanan, kegiatan harian, progres 0–100%, dan evaluasi.
- **M04 Keuangan & Anggaran**: Arus kas, kategori, bukti privat, pembatalan tercatat (*void*), ekspor CSV & PDF.
- **M05 Pelaporan & Evaluasi**: Rekapitulasi bulanan/tahunan lintas modul dan evaluasi kinerja.
- **M06 Komunikasi & Informasi**: Pengumuman bertarget audiens dengan notifikasi otomatis.
- **M07 Pendidikan & Akademik**: Kelas, mata pelajaran, jadwal, absensi, dan nilai santri.
- **M08 Manajemen Santri**: Buku induk santri, status, dan relasi wali santri.
- **M09 Inventaris & Fasilitas**: Aset, kondisi barang, lokasi, dan peminjaman.
- **M10 SDM & Kepengurusan**: Data ustaz/pengurus, jabatan, dan penugasan bagian.

## Peran Pengguna (RBAC)
1. `pimpinan_pondok` — Akses menyeluruh sesuai kebijakan pesantren.
2. `admin_sekretariat` — Administrasi, persuratan, data santri/SDM, dan pengumuman.
3. `bendahara` — Pencatatan dan pembatalan transaksi keuangan serta anggaran.
4. `kepala_bagian` — Program kerja, kegiatan, dan laporan bagian.
5. `ustaz_pengurus` — Operasional harian, akademik, tugas, dan informasi terkait.
6. `wali_santri` — Hanya mengakses data anak yang tertaut dan pengumuman resmi.

## Urutan Migrasi Database (`supabase/migrations/`)
Jalankan berurutan di Supabase SQL Editor:
1. `001_auth_rbac.sql`
2. `002_dashboard_core.sql`
3. `003_administration.sql`
4. `004_programs.sql`
5. `005_finance.sql`
6. `006_reports.sql`
7. `007_announcements.sql`
8. `008_students.sql`
9. `009_education.sql`
10. `010_inventory_hr.sql`

## Pengembangan & Build di Termux
1. Salin `.env.example` menjadi `.env.local` dan isi `VITE_SUPABASE_URL` serta `VITE_SUPABASE_ANON_KEY`.
2. Jalankan pengembangan: `npm run dev -- --host`
3. Build produksi: `npm run build`
4. Pratinjau build lokal: `npm run preview -- --host`

## Deployment (GitHub & Cloudflare Pages)
- **Build command**: `npm run build`
- **Build output directory**: `dist`
- **Environment variables** di Cloudflare Pages: `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
