import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderPlus,
  Loader2,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { DEFAULT_PUBLISHABLE_KEY } from '../constants/defaultBuckets';
import {
  clearSupabaseOverrides,
  getStoredSupabaseOverrides,
  isValidSupabaseUrl,
  resolveSupabaseConfig,
  saveSupabaseOverrides,
} from '../lib/supabaseClient';
import { getPublicFileUrl } from '../services/storageService';
import type { StorageEntry } from '../types/storage';
import {
  formatBytes,
  formatDate,
  getExtensionLabel,
  sanitizeBucketName,
  sanitizeFolderName,
} from '../utils/fileUtils';
import { DocumentPreviewContent } from './DocumentPreviewContent';
import { FileIcon } from './FileIcon';

interface ModalWrapperProps {
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: string;
  children: ReactNode;
}

function ModalWrapper({
  open,
  onClose,
  title,
  maxWidth = 'max-w-md',
  children,
}: ModalWrapperProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidth} bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden`}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-bold text-slate-900 truncate">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

/* 1. Create Bucket Modal */
interface CreateBucketModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (bucketName: string) => Promise<void>;
}

export function CreateBucketModal({
  open,
  onClose,
  onCreate,
}: CreateBucketModalProps) {
  const [name, setName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
      setError('');
    }
  }, [open]);

  const sanitized = sanitizeBucketName(name);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!sanitized || sanitized.length < 3) {
      setError('Nama bucket minimal 3 karakter (huruf kecil, angka, tanda hubung).');
      return;
    }
    setIsSubmitting(true);
    setError('');
    try {
      await onCreate(sanitized);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat bucket');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <ModalWrapper open={open} onClose={onClose} title="Buat Bucket Baru">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="bucket-name-input"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Nama Bucket
          </label>
          <input
            id="bucket-name-input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="misal: bucket-akademik"
            autoFocus
            className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
          />
          {name && sanitized !== name && (
            <p className="text-xs text-slate-500 mt-1.5">
              Akan dibuat sebagai:{' '}
              <span className="font-mono font-semibold text-teal-700">
                {sanitized || '—'}
              </span>
            </p>
          )}
          <p className="text-xs text-slate-500 mt-1.5">
            Bucket akan dibuat dengan akses publik (<span className="font-mono">public: true</span>).
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !sanitized}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 rounded-lg transition-colors cursor-pointer"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>Buat Bucket</span>
          </button>
        </div>
      </form>
    </ModalWrapper>
  );
}

/* 2. Create Folder Modal */
interface CreateFolderModalProps {
  open: boolean;
  bucketName: string;
  currentPath: string;
  onClose: () => void;
  onCreate: (folderName: string) => Promise<void>;
}

export function CreateFolderModal({
  open,
  bucketName,
  currentPath,
  onClose,
  onCreate,
}: CreateFolderModalProps) {
  const [folderName, setFolderName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setFolderName('');
      setError('');
    }
  }, [open]);

  const sanitized = sanitizeFolderName(folderName);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!sanitized) {
      setError('Nama folder tidak boleh kosong.');
      return;
    }
    setIsSubmitting(true);
    setError('');
    try {
      await onCreate(sanitized);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat folder');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <ModalWrapper open={open} onClose={onClose} title="Buat Folder Baru">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="text-xs text-slate-500">
          Lokasi tujuan:{' '}
          <span className="font-mono text-slate-800 font-medium">
            {bucketName}
            {currentPath ? ` / ${currentPath}` : ' /'}
          </span>
        </div>

        <div>
          <label
            htmlFor="folder-name-input"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Nama Folder
          </label>
          <input
            id="folder-name-input"
            type="text"
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            placeholder="misal: Data Mahasiswa"
            autoFocus
            className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
          />
          <p className="text-xs text-slate-500 mt-1.5">
            Objek penanda <span className="font-mono">.keep</span> akan dibuat otomatis agar folder tetap tampil meski masih kosong.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !sanitized}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 rounded-lg transition-colors cursor-pointer"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FolderPlus className="w-4 h-4" />
            )}
            <span>Buat Folder</span>
          </button>
        </div>
      </form>
    </ModalWrapper>
  );
}

/* 3. Delete Bucket Confirmation Modal */
interface DeleteBucketModalProps {
  open: boolean;
  bucketName: string | null;
  fileCount: number;
  onClose: () => void;
  onConfirm: (bucketName: string) => Promise<void>;
}

export function DeleteBucketModal({
  open,
  bucketName,
  fileCount,
  onClose,
  onConfirm,
}: DeleteBucketModalProps) {
  const [confirmInput, setConfirmInput] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setConfirmInput('');
      setError('');
    }
  }, [open]);

  if (!bucketName) return null;

  const isConfirmed = confirmInput.trim() === bucketName;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!bucketName || !isConfirmed) return;
    setIsDeleting(true);
    setError('');
    try {
      await onConfirm(bucketName);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus bucket');
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <ModalWrapper open={open} onClose={onClose} title="Hapus Bucket">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-3 p-3.5 rounded-lg bg-rose-50 border border-rose-200">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs text-rose-800 leading-relaxed">
            <p className="font-semibold mb-1">
              Tindakan ini bersifat permanen.
            </p>
            <p>
              Seluruh folder dan{' '}
              <span className="font-mono font-semibold">{fileCount}</span> file di
              dalam bucket{' '}
              <span className="font-mono font-semibold">{bucketName}</span> akan
              ikut terhapus dari Supabase Storage.
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="confirm-delete-bucket"
            className="block text-sm text-slate-700 mb-1.5"
          >
            Ketik <span className="font-mono font-semibold text-slate-900">{bucketName}</span> untuk mengonfirmasi:
          </label>
          <input
            id="confirm-delete-bucket"
            type="text"
            value={confirmInput}
            onChange={(e) => setConfirmInput(e.target.value)}
            placeholder={bucketName}
            autoFocus
            className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
          />
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={!isConfirmed || isDeleting}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 rounded-lg transition-colors cursor-pointer"
          >
            {isDeleting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Trash2 className="w-4 h-4" />
            )}
            <span>Hapus Bucket Permanen</span>
          </button>
        </div>
      </form>
    </ModalWrapper>
  );
}

/* 4. Delete File Confirmation Modal */
interface DeleteFileModalProps {
  open: boolean;
  file: { bucketName: string; fullPath: string; name: string } | null;
  onClose: () => void;
  onConfirm: (bucketName: string, fullPath: string) => Promise<void>;
}

export function DeleteFileModal({
  open,
  file,
  onClose,
  onConfirm,
}: DeleteFileModalProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) setError('');
  }, [open]);

  if (!file) return null;

  async function handleConfirm() {
    if (!file) return;
    setIsDeleting(true);
    setError('');
    try {
      await onConfirm(file.bucketName, file.fullPath);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus file');
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <ModalWrapper open={open} onClose={onClose} title="Hapus File">
      <div className="space-y-4">
        <p className="text-sm text-slate-700 leading-relaxed">
          Apakah Anda yakin ingin menghapus dokumen{' '}
          <span className="font-semibold text-slate-900">{file.name}</span>?
        </p>
        <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-600 break-all">
          {file.bucketName}/{file.fullPath}
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isDeleting}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 rounded-lg transition-colors cursor-pointer"
          >
            {isDeleting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Trash2 className="w-4 h-4" />
            )}
            <span>Hapus File</span>
          </button>
        </div>
      </div>
    </ModalWrapper>
  );
}

/* 5. Supabase Settings Modal */
interface SupabaseSettingsModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const RLS_SQL_SNIPPET = `-- Jalankan di Supabase SQL Editor bila akses bucket/file publik diblokir RLS
CREATE POLICY "Public Bucket Access" ON storage.buckets
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Public Object Access" ON storage.objects
  FOR ALL USING (true) WITH CHECK (true);`;

export function SupabaseSettingsModal({
  open,
  onClose,
  onSaved,
}: SupabaseSettingsModalProps) {
  const [urlInput, setUrlInput] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [error, setError] = useState('');
  const [showRlsHelp, setShowRlsHelp] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const currentConfig = resolveSupabaseConfig();

  useEffect(() => {
    if (open) {
      const overrides = getStoredSupabaseOverrides();
      const resolved = resolveSupabaseConfig();
      setUrlInput(overrides.url || resolved.url);
      setKeyInput(overrides.key || resolved.key || DEFAULT_PUBLISHABLE_KEY);
      setError('');
      setCopiedSql(false);
    }
  }, [open]);

  function handleSave(e: FormEvent) {
    e.preventDefault();
    const cleanUrl = urlInput.trim();
    const cleanKey = keyInput.trim();

    if (!isValidSupabaseUrl(cleanUrl)) {
      setError(
        'Masukkan URL Supabase yang valid (contoh: https://abcdefgh.supabase.co).'
      );
      return;
    }

    if (!cleanKey) {
      setError('API Key tidak boleh kosong.');
      return;
    }

    saveSupabaseOverrides(cleanUrl, cleanKey);
    onSaved();
    onClose();
  }

  function handleReset() {
    clearSupabaseOverrides();
    onSaved();
    onClose();
  }

  async function handleCopySql() {
    try {
      await navigator.clipboard.writeText(RLS_SQL_SNIPPET);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Ignore clipboard error
    }
  }

  return (
    <ModalWrapper
      open={open}
      onClose={onClose}
      title="Pengaturan Koneksi Supabase"
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
          <div>
            Sumber URL aktif:{' '}
            <span className="font-mono font-semibold text-slate-800">
              {currentConfig.source.url === 'env'
                ? '.env (VITE_SUPABASE_URL)'
                : currentConfig.source.url === 'localStorage'
                  ? 'localStorage (Pengaturan UI)'
                  : 'Belum diatur'}
            </span>
          </div>
          <div>
            Sumber Key aktif:{' '}
            <span className="font-mono font-semibold text-slate-800">
              {currentConfig.source.key === 'env'
                ? '.env (VITE_SUPABASE_ANON_KEY / PUBLISHABLE)'
                : currentConfig.source.key === 'localStorage'
                  ? 'localStorage (Pengaturan UI)'
                  : 'Default Publishable Key'}
            </span>
          </div>
        </div>

        <div>
          <label
            htmlFor="supabase-url-input"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Supabase Project URL (<span className="font-mono text-xs">VITE_SUPABASE_URL</span>)
          </label>
          <input
            id="supabase-url-input"
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://your-project-id.supabase.co"
            className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
          />
        </div>

        <div>
          <label
            htmlFor="supabase-key-input"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Publishable / Anon API Key
          </label>
          <input
            id="supabase-key-input"
            type="text"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder={DEFAULT_PUBLISHABLE_KEY}
            className="w-full px-3.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Disimpan aman di <span className="font-mono">localStorage</span> browser jika belum tersedia di variabel environment.
          </p>
        </div>

        {/* Collapsible RLS Policy Helper */}
        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <button
            type="button"
            onClick={() => setShowRlsHelp((prev) => !prev)}
            className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <span>Panduan SQL Policy Publik Supabase Storage (opsional)</span>
            <span className="text-teal-700">{showRlsHelp ? 'Tutup' : 'Lihat'}</span>
          </button>
          {showRlsHelp && (
            <div className="p-3 bg-slate-900 text-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  Supabase SQL Editor
                </span>
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="inline-flex items-center gap-1 text-[11px] text-teal-300 hover:text-teal-200 cursor-pointer"
                >
                  {copiedSql ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>Disalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Salin SQL</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="text-[11px] font-mono overflow-x-auto leading-relaxed">
                {RLS_SQL_SNIPPET}
              </pre>
            </div>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            Reset ke Default / .env
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              <span>Simpan & Hubungkan</span>
            </button>
          </div>
        </div>
      </form>
    </ModalWrapper>
  );
}

/* 6. File Preview Modal */
interface FilePreviewModalProps {
  open: boolean;
  bucketName: string;
  file: StorageEntry | null;
  onClose: () => void;
}

export function FilePreviewModal({
  open,
  bucketName,
  file,
  onClose,
}: FilePreviewModalProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (open) setCopiedUrl(false);
  }, [open, file]);

  if (!file) return null;

  const publicUrl = file.publicUrl || getPublicFileUrl(bucketName, file.fullPath);
  const downloadUrl = getPublicFileUrl(bucketName, file.fullPath, file.name);

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Ignore error
    }
  }

  return (
    <ModalWrapper
      open={open}
      onClose={onClose}
      title="Pratinjau Dokumen"
      maxWidth="max-w-4xl"
    >
      <div className="space-y-4">
        {/* File Header Info */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-3 min-w-0">
            <FileIcon type="file" filename={file.name} />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">
                {file.name}
              </div>
              <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                <span>{getExtensionLabel(file.name)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatBytes(file.size)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatDate(file.updatedAt || file.createdAt)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {copiedUrl ? (
                <>
                  <Check className="w-3.5 h-3.5 text-teal-600" />
                  <span>URL Disalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin URL</span>
                </>
              )}
            </button>

            <a
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Buka di Tab Baru</span>
            </a>

            <a
              href={downloadUrl}
              download={file.name}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh</span>
            </a>
          </div>
        </div>

        {/* Rich Document Preview Body */}
        <DocumentPreviewContent
          file={file}
          publicUrl={publicUrl}
          downloadUrl={downloadUrl}
        />
      </div>
    </ModalWrapper>
  );
}
