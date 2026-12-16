import type { RoleCode } from "./auth";

export interface ModuleItem {
  id: string;
  code: string;
  title: string;
  description: string;
  path: string;
  status: "mvp" | "planned";
  allowedRoles: RoleCode[];
}

export const PESANTREN_MODULES: ModuleItem[] = [
  {
    id: "dashboard",
    code: "M01",
    title: "Dashboard Utama",
    description:
      "Ringkasan aktivitas, statistik santri, keuangan, dan agenda pesantren.",
    path: "/",
    status: "mvp",
    allowedRoles: [
      "pimpinan_pondok",
      "admin_it",
      "admin_sekretariat",
      "bendahara",
      "kepala_bagian",
      "ustaz_pengurus",
      "wali_santri",
    ],
  },
  {
    id: "administration",
    code: "M02",
    title: "Administrasi & Persuratan",
    description:
      "Surat masuk, surat keluar, nomor otomatis, disposisi, dan arsip digital.",
    path: "/modul/administrasi",
    status: "mvp",
    allowedRoles: [
      "pimpinan_pondok",
      "admin_it",
      "admin_sekretariat",
      "kepala_bagian",
    ],
  },
  {
    id: "programs",
    code: "M03",
    title: "Program Kerja & Kegiatan",
    description:
      "Program tahunan, bulanan, kegiatan harian, PIC, dan progres pelaksanaan.",
    path: "/modul/program",
    status: "planned",
    allowedRoles: [
      "pimpinan_pondok",
      "admin_it",
      "admin_sekretariat",
      "kepala_bagian",
      "ustaz_pengurus",
    ],
  },
  {
    id: "finance",
    code: "M04",
    title: "Keuangan & Anggaran",
    description:
      "Pemasukan, pengeluaran, anggaran bagian, saldo kas, dan laporan keuangan.",
    path: "/modul/keuangan",
    status: "mvp",
    allowedRoles: [
      "pimpinan_pondok",
      "admin_it",
      "admin_sekretariat",
      "bendahara",
    ],
  },
  {
    id: "reports",
    code: "M05",
    title: "Pelaporan & Evaluasi",
    description:
      "Rekapitulasi laporan kegiatan, administrasi, keuangan, dan evaluasi kinerja.",
    path: "/modul/laporan",
    status: "planned",
    allowedRoles: [
      "pimpinan_pondok",
      "admin_it",
      "admin_sekretariat",
      "bendahara",
      "kepala_bagian",
    ],
  },
  {
    id: "announcements",
    code: "M06",
    title: "Komunikasi & Informasi",
    description:
      "Pengumuman internal, informasi kegiatan, dan notifikasi per bagian.",
    path: "/modul/komunikasi",
    status: "planned",
    allowedRoles: [
      "pimpinan_pondok",
      "admin_it",
      "admin_sekretariat",
      "bendahara",
      "kepala_bagian",
      "ustaz_pengurus",
      "wali_santri",
    ],
  },
  {
    id: "education",
    code: "M07",
    title: "Pendidikan & Akademik",
    description:
      "Data kelas, mata pelajaran, jadwal, kehadiran, dan penilaian santri.",
    path: "/modul/akademik",
    status: "planned",
    allowedRoles: [
      "pimpinan_pondok",
      "admin_it",
      "admin_sekretariat",
      "kepala_bagian",
      "ustaz_pengurus",
      "wali_santri",
    ],
  },
  {
    id: "students",
    code: "M08",
    title: "Manajemen Santri",
    description:
      "Identitas santri, NIS, data wali santri, dan status pendidikan.",
    path: "/modul/santri",
    status: "mvp",
    allowedRoles: [
      "pimpinan_pondok",
      "admin_it",
      "admin_sekretariat",
      "bendahara",
      "kepala_bagian",
      "ustaz_pengurus",
      "wali_santri",
    ],
  },
  {
    id: "inventory",
    code: "M09",
    title: "Inventaris & Fasilitas",
    description:
      "Pendataan aset, kondisi barang, peminjaman, dan pemeliharaan fasilitas.",
    path: "/modul/inventaris",
    status: "planned",
    allowedRoles: [
      "pimpinan_pondok",
      "admin_it",
      "admin_sekretariat",
      "kepala_bagian",
      "ustaz_pengurus",
    ],
  },
  {
    id: "hr",
    code: "M10",
    title: "SDM & Kepengurusan",
    description:
      "Data ustaz dan pengurus, struktur organisasi, jabatan, dan penugasan.",
    path: "/modul/sdm",
    status: "planned",
    allowedRoles: [
      "pimpinan_pondok",
      "admin_it",
      "admin_sekretariat",
      "kepala_bagian",
    ],
  },
  {
    id: "student_payments",
    code: "M11",
    title: "Pembayaran Santri",
    description: "Ceklis SPP bulanan dan status lunas/belum lunas tagihan santri.",
    path: "/modul/pembayaran",
    status: "mvp",
    allowedRoles: [
      "pimpinan_pondok",
      "admin_it",
      "admin_sekretariat",
      "bendahara",
      "wali_santri",
    ],
  },
  {
    id: "rules",
    code: "M12",
    title: "Adab, SK & Tata Tertib",
    description:
      "Peraturan umum pondok, SK pimpinan, sistem poin, dan rekap otomatis poin santri.",
    path: "/modul/tata-tertib",
    status: "mvp",
    allowedRoles: [
      "pimpinan_pondok",
      "admin_it",
      "admin_sekretariat",
      "bendahara",
      "kepala_bagian",
      "ustaz_pengurus",
      "wali_santri",
    ],
  },
];
