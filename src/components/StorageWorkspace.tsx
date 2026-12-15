import {
  AlertCircle,
  ChevronRight,
  CloudUpload,
  Download,
  Eye,
  FolderPlus,
  Globe,
  Loader2,
  Menu,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import { getPublicFileUrl } from '../services/storageService';
import type {
  BucketInfo,
  IndexedFileItem,
  StorageEntry,
} from '../types/storage';
import {
  formatBytes,
  formatDate,
  getExtensionLabel,
} from '../utils/fileUtils';
import { FileIcon } from './FileIcon';

interface RejectedFileNotice {
  name: string;
  reason: string;
}

interface StorageWorkspaceProps {
  isSupabaseConfigured: boolean;
  buckets: BucketInfo[];
  activeBucket: string | null;
  currentPath: string;
  entries: StorageEntry[];
  isLoadingEntries: boolean;
  directoryError: string | null;
  searchQuery: string;
  searchAllBuckets: boolean;
  searchResults: IndexedFileItem[];
  isSearchingIndex: boolean;
  isUploading: boolean;
  uploadTargetLabel: string;
  rejectedNotices: RejectedFileNotice[];
  onDismissRejected: () => void;
  onOpenMobileSidebar: () => void;
  onOpenSettings: () => void;
  onNavigateBreadcrumb: (path: string) => void;
  onEnterFolder: (folderFullPath: string) => void;
  onJumpToLocation: (bucketName: string, folderPath: string) => void;
  onRefresh: () => void;
  onSearchQueryChange: (q: string) => void;
  onToggleSearchAllBuckets: (checked: boolean) => void;
  onOpenCreateFolder: () => void;
  onOpenDeleteBucket: () => void;
  onFilesSelected: (files: FileList | File[]) => void;
  onPreviewFile: (bucketName: string, file: StorageEntry) => void;
  onRequestDeleteFile: (bucketName: string, file: StorageEntry) => void;
  onInitializeDefaults: () => void;
  isInitializingDefaults: boolean;
}

export function StorageWorkspace({
  isSupabaseConfigured,
  buckets,
  activeBucket,
  currentPath,
  entries,
  isLoadingEntries,
  directoryError,
  searchQuery,
  searchAllBuckets,
  searchResults,
  isSearchingIndex,
  isUploading,
  uploadTargetLabel,
  rejectedNotices,
  onDismissRejected,
  onOpenMobileSidebar,
  onOpenSettings,
  onNavigateBreadcrumb,
  onEnterFolder,
  onJumpToLocation,
  onRefresh,
  onSearchQueryChange,
  onToggleSearchAllBuckets,
  onOpenCreateFolder,
  onOpenDeleteBucket,
  onFilesSelected,
  onPreviewFile,
  onRequestDeleteFile,
  onInitializeDefaults,
  isInitializingDefaults,
}: StorageWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const pathSegments = currentPath ? currentPath.split('/').filter(Boolean) : [];
  const isSearchActive = searchQuery.trim().length > 0;
  const activeBucketInfo = buckets.find((b) => b.name === activeBucket);

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (!activeBucket || !isSupabaseConfigured) return;
    if (!isDraggingOver) setIsDraggingOver(true);
  }

  function handleDragLeave(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    if (!activeBucket || !isSupabaseConfigured) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  }

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(e.target.files);
      e.target.value = '';
    }
  }

  function triggerFilePicker() {
    if (!activeBucket || !isSupabaseConfigured || isUploading) return;
    fileInputRef.current?.click();
  }

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full bg-slate-50">
      {/* Hidden multi-file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.xlsx,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/jpeg"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Top Header with Breadcrumbs */}
      <header className="h-16 px-4 sm:px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Buka daftar bucket"
            className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          {activeBucket ? (
            <nav
              aria-label="Breadcrumb lokasi"
              className="flex items-center gap-1.5 text-sm min-w-0 overflow-x-auto"
            >
              <button
                type="button"
                onClick={() => onNavigateBreadcrumb('')}
                className={`font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  pathSegments.length === 0
                    ? 'text-slate-900'
                    : 'text-teal-700 hover:text-teal-900'
                }`}
              >
                {activeBucket}
              </button>

              {pathSegments.map((segment, index) => {
                const targetPath = pathSegments.slice(0, index + 1).join('/');
                const isLast = index === pathSegments.length - 1;
                return (
                  <div
                    key={targetPath}
                    className="flex items-center gap-1.5 min-w-0 shrink-0"
                  >
                    <ChevronRight
                      className="w-4 h-4 text-slate-400 shrink-0"
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      onClick={() => onNavigateBreadcrumb(targetPath)}
                      className={`whitespace-nowrap transition-colors cursor-pointer ${
                        isLast
                          ? 'font-semibold text-slate-900'
                          : 'font-medium text-teal-700 hover:text-teal-900'
                      }`}
                    >
                      {segment}
                    </button>
                  </div>
                );
              })}
            </nav>
          ) : (
            <div className="text-sm font-semibold text-slate-700 truncate">
              {isSupabaseConfigured
                ? 'Pilih atau Buat Bucket Akademik'
                : 'Konfigurasi Supabase Storage'}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeBucketInfo && (
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate-500 mr-2 whitespace-nowrap">
              <Globe className="w-3.5 h-3.5 text-teal-600" />
              <span>{activeBucketInfo.public ? 'Publik' : 'Privat'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {activeBucketInfo.fileCount} file
              </span>
            </span>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={!isSupabaseConfigured || isLoadingEntries}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoadingEntries ? 'animate-spin' : ''}`}
            />
            <span className="hidden sm:inline">Muat ulang</span>
          </button>
        </div>
      </header>

      {/* Main Content Body */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-6xl mx-auto space-y-5">
          {/* Unconfigured Supabase Onboarding Prompt */}
          {!isSupabaseConfigured ? (
            <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 max-w-2xl mx-auto mt-6 space-y-5">
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-slate-900">
                  Hubungkan ke Proyek Supabase Anda
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Publishable API key default sudah disiapkan secara otomatis.
                  Masukkan{' '}
                  <span className="font-mono text-xs font-semibold text-slate-800">
                    VITE_SUPABASE_URL
                  </span>{' '}
                  proyek Supabase Anda untuk mulai mengelola 5 bucket dokumen
                  akademik secara langsung.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Settings className="w-4 h-4" />
                  <span>Atur URL & Koneksi Supabase</span>
                </button>
              </div>
            </div>
          ) : !activeBucket ? (
            /* No Bucket Selected State */
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center max-w-xl mx-auto mt-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">
                Belum Ada Bucket Aktif
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Pilih bucket dari panel sebelah kiri, buat bucket baru, atau
                inisialisasi 5 bucket akademik default beserta struktur
                foldernya sekaligus.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onInitializeDefaults}
                  disabled={isInitializingDefaults}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 rounded-lg transition-colors cursor-pointer"
                >
                  {isInitializingDefaults ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FolderPlus className="w-4 h-4" />
                  )}
                  <span>Inisialisasi Bucket & Folder Default</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Toolbar */}
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                {/* Search Input + All Buckets Toggle */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => onSearchQueryChange(e.target.value)}
                      placeholder="Cari nama..."
                      aria-label="Cari nama file"
                      className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => onSearchQueryChange('')}
                        aria-label="Bersihkan pencarian"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer select-none whitespace-nowrap shrink-0 hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={searchAllBuckets}
                      onChange={(e) => onToggleSearchAllBuckets(e.target.checked)}
                      className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    <span>Cari di semua bucket</span>
                  </label>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onOpenCreateFolder}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4 text-teal-700" />
                    <span>Folder baru</span>
                  </button>

                  <button
                    type="button"
                    onClick={triggerFilePicker}
                    disabled={isUploading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isUploading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>{isUploading ? 'Mengunggah...' : 'Unggah file'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenDeleteBucket}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-rose-700 bg-white hover:bg-rose-50 border border-rose-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Hapus bucket</span>
                  </button>
                </div>
              </div>

              {/* Rejected File Warning Banner */}
              {rejectedNotices.length > 0 && (
                <div
                  role="alert"
                  className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                    <div className="text-xs text-amber-900 space-y-1">
                      <p className="font-semibold">
                        Beberapa file ditolak karena format tidak sesuai ketentuan:
                      </p>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {rejectedNotices.map((item, idx) => (
                          <li key={`${item.name}-${idx}`}>
                            <span className="font-medium">{item.name}</span> —{' '}
                            {item.reason}
                          </li>
                        ))}
                      </ul>
                      <p className="text-amber-800 pt-0.5">
                        Format yang diizinkan: <span className="font-semibold">PDF, DOCX, XLSX, dan JPG/JPEG</span>.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onDismissRejected}
                    aria-label="Tutup peringatan"
                    className="p-1 rounded-md text-amber-700 hover:bg-amber-100 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Drag and Drop Upload Zone */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={triggerFilePicker}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerFilePicker();
                  }
                }}
                className={`rounded-xl border-2 border-dashed px-6 py-5 text-center transition-colors cursor-pointer ${
                  isDraggingOver
                    ? 'border-teal-500 bg-teal-50/80'
                    : 'border-slate-300 bg-white hover:border-teal-400 hover:bg-teal-50/30'
                }`}
              >
                <div className="flex flex-col items-center gap-2">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                      isDraggingOver
                        ? 'bg-teal-100 text-teal-700'
                        : 'bg-slate-100 text-teal-700'
                    }`}
                  >
                    {isUploading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <CloudUpload className="w-5 h-5" />
                    )}
                  </div>
                  <p className="text-sm font-medium text-slate-800">
                    Seret file ke sini untuk mengunggah ke{' '}
                    <span className="font-mono font-semibold text-teal-700">
                      {uploadTargetLabel}/
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Klik kotak ini atau seret satu/banyak file · Format diizinkan: PDF, DOCX, XLSX, JPG/JPEG
                  </p>
                </div>
              </div>

              {/* Real-Time Search Results OR Directory Table */}
              {isSearchActive ? (
                <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60">
                    <div className="text-xs text-slate-600">
                      Hasil pencarian untuk{' '}
                      <span className="font-semibold text-slate-900">
                        “{searchQuery.trim()}”
                      </span>{' '}
                      {searchAllBuckets ? (
                        <span>di semua bucket</span>
                      ) : (
                        <span>
                          di <span className="font-mono">{activeBucket}</span>
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-500">
                      {isSearchingIndex
                        ? 'Memindai...'
                        : `${searchResults.length} file ditemukan`}
                    </div>
                  </div>

                  {isSearchingIndex ? (
                    <div className="p-8 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
                      <span>Mencari dokumen...</span>
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="p-10 text-center space-y-2">
                      <p className="text-sm font-medium text-slate-700">
                        Tidak ada file yang cocok dengan “{searchQuery.trim()}”.
                      </p>
                      <p className="text-xs text-slate-500">
                        Coba kata kunci lain atau aktifkan opsi “Cari di semua bucket”.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {searchResults.map((item) => {
                        const downloadUrl = getPublicFileUrl(
                          item.bucketName,
                          item.fullPath,
                          item.name
                        );
                        return (
                          <div
                            key={`${item.bucketName}::${item.fullPath}`}
                            className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <FileIcon type="file" filename={item.name} />
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-semibold text-slate-900 truncate">
                                  {item.name}
                                </div>
                                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onJumpToLocation(
                                        item.bucketName,
                                        item.folderPath
                                      )
                                    }
                                    className="font-mono text-teal-700 hover:text-teal-900 hover:underline truncate max-w-full cursor-pointer"
                                    title="Buka folder lokasi file"
                                  >
                                    {item.bucketName}
                                    {item.folderPath
                                      ? ` / ${item.folderPath}`
                                      : ' /'}
                                  </button>
                                  <span aria-hidden="true">·</span>
                                  <span>{getExtensionLabel(item.name)}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    {formatBytes(item.size)}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="tabular-nums">
                                    {formatDate(item.updatedAt || item.createdAt)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                              <button
                                type="button"
                                onClick={() =>
                                  onPreviewFile(item.bucketName, item)
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Lihat</span>
                              </button>

                              <a
                                href={downloadUrl}
                                download={item.name}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors whitespace-nowrap"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Unduh</span>
                              </a>

                              <button
                                type="button"
                                onClick={() =>
                                  onRequestDeleteFile(item.bucketName, item)
                                }
                                aria-label={`Hapus ${item.name}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              ) : (
                /* Directory Listing */
                <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/60">
                    <span className="text-xs font-semibold text-slate-600">
                      Daftar Folder & File
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      {entries.length} item
                    </span>
                  </div>

                  {directoryError ? (
                    <div className="p-8 text-center space-y-3">
                      <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
                      <p className="text-sm text-rose-700 max-w-lg mx-auto">
                        {directoryError}
                      </p>
                      <button
                        type="button"
                        onClick={onRefresh}
                        className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer"
                      >
                        Coba Lagi
                      </button>
                    </div>
                  ) : isLoadingEntries ? (
                    <div className="divide-y divide-slate-200">
                      {[1, 2, 3, 4].map((row) => (
                        <div
                          key={row}
                          className="px-5 py-3.5 flex items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-3 flex-1">
                            <div className="w-9 h-9 rounded-lg bg-slate-100 animate-pulse" />
                            <div className="space-y-1.5 flex-1 max-w-xs">
                              <div className="h-3.5 bg-slate-100 rounded animate-pulse w-3/4" />
                              <div className="h-2.5 bg-slate-100 rounded animate-pulse w-1/2" />
                            </div>
                          </div>
                          <div className="h-7 w-28 bg-slate-100 rounded animate-pulse" />
                        </div>
                      ))}
                    </div>
                  ) : entries.length === 0 ? (
                    <div className="p-10 text-center space-y-3">
                      <p className="text-sm font-medium text-slate-700">
                        Folder ini masih kosong.
                      </p>
                      <p className="text-xs text-slate-500">
                        Buat folder baru atau unggah dokumen akademik (PDF,
                        DOCX, XLSX, JPG) ke lokasi ini.
                      </p>
                      <div className="flex items-center justify-center gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={onOpenCreateFolder}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                        >
                          <FolderPlus className="w-3.5 h-3.5 text-teal-700" />
                          <span>Folder baru</span>
                        </button>
                        <button
                          type="button"
                          onClick={triggerFilePicker}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Unggah file</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {entries.map((entry) => {
                        if (entry.type === 'folder') {
                          return (
                            <button
                              key={`folder::${entry.fullPath}`}
                              type="button"
                              onClick={() => onEnterFolder(entry.fullPath)}
                              className="w-full px-5 py-3 flex items-center justify-between gap-4 hover:bg-teal-50/40 transition-colors text-left cursor-pointer group"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <FileIcon type="folder" filename={entry.name} />
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-slate-900 group-hover:text-teal-800 truncate">
                                    {entry.name}
                                  </div>
                                  <div className="text-xs text-slate-500">
                                    Folder
                                  </div>
                                </div>
                              </div>

                              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-teal-700 shrink-0" />
                            </button>
                          );
                        }

                        const downloadUrl = getPublicFileUrl(
                          activeBucket,
                          entry.fullPath,
                          entry.name
                        );

                        return (
                          <div
                            key={`file::${entry.fullPath}`}
                            className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <FileIcon type="file" filename={entry.name} />
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-medium text-slate-900 truncate">
                                  {entry.name}
                                </div>
                                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                                  <span>{getExtensionLabel(entry.name)}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    {formatBytes(entry.size)}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="tabular-nums">
                                    {formatDate(entry.updatedAt || entry.createdAt)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                              <button
                                type="button"
                                onClick={() =>
                                  onPreviewFile(activeBucket, entry)
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Lihat</span>
                              </button>

                              <a
                                href={downloadUrl}
                                download={entry.name}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors whitespace-nowrap"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Unduh</span>
                              </a>

                              <button
                                type="button"
                                onClick={() =>
                                  onRequestDeleteFile(activeBucket, entry)
                                }
                                aria-label={`Hapus ${entry.name}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
