import type { DefaultBucketSpec } from '../types/storage';

export const DEFAULT_PUBLISHABLE_KEY =
  'sb_publishable_XIZJqFSk3WDwb8Ht5BhiwQ_FNAQoRI6';

export const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.xlsx', '.jpg', '.jpeg'] as const;

export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/jpeg',
  'image/jpg',
]);

export const INTERNAL_PLACEHOLDER_FILES = new Set([
  '.keep',
  '.emptyFolderPlaceholder',
]);

export const DEFAULT_BUCKETS: DefaultBucketSpec[] = [
  {
    name: 'bucket-akademik',
    description: 'Penyimpanan data mahasiswa',
    folders: [
      'Data Mahasiswa',
      'Data Nilai',
      'Kartu_Rencana_Studi',
      'Transkrip_Nilai',
    ],
  },
  {
    name: 'bucket-dosen',
    description: 'Penyimpanan data dosen',
    folders: ['Data Dosen', 'RPS', 'Materi_Pengajaran'],
  },
  {
    name: 'bucket-materi',
    description: 'Penyimpanan materi perkuliahan',
    folders: ['Pertemuan_1_7', 'Pertemuan_8_14', 'Modul_Praktikum'],
  },
  {
    name: 'bucket-administrasi',
    description: 'Dokumen administrasi',
    folders: ['Surat_Keputusan', 'Administrasi_Umum', 'Kepegawaian'],
  },
  {
    name: 'bucket-arsip',
    description: 'Penyimpanan arsip akademik',
    folders: ['Arsip_Semester', 'Laporan_Tahunan', 'Dokumen_Akreditasi'],
  },
];

export const BUCKET_DESCRIPTION_MAP: Record<string, string> = Object.fromEntries(
  DEFAULT_BUCKETS.map((b) => [b.name, b.description])
);
