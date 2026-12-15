import {
  Database,
  FolderPlus,
  HardDrive,
  Loader2,
  Plus,
  Settings,
  X,
} from 'lucide-react';
import type { BucketInfo } from '../types/storage';
import { formatBytes } from '../utils/fileUtils';

interface SidebarProps {
  buckets: BucketInfo[];
  activeBucket: string | null;
  isLoadingBuckets: boolean;
  isInitializingDefaults: boolean;
  initStatusText: string;
  isSupabaseConfigured: boolean;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onSelectBucket: (bucketName: string) => void;
  onOpenCreateBucket: () => void;
  onInitializeDefaults: () => void;
  onOpenSettings: () => void;
}

export function Sidebar({
  buckets,
  activeBucket,
  isLoadingBuckets,
  isInitializingDefaults,
  initStatusText,
  isSupabaseConfigured,
  isOpenMobile,
  onCloseMobile,
  onSelectBucket,
  onOpenCreateBucket,
  onInitializeDefaults,
  onOpenSettings,
}: SidebarProps) {
  const totalBytes = buckets.reduce((acc, b) => acc + b.totalSize, 0);

  const sidebarContent = (
    <aside className="flex flex-col h-full w-[276px] bg-white border-r border-slate-200 select-none">
      {/* Top Brand & Primary Bucket Action */}
      <div className="p-4 border-b border-slate-200">
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
              <HardDrive className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-[15px] font-bold tracking-tight text-slate-900 truncate">
                Bucket Storage
              </h1>
              <p className="text-xs text-slate-500 truncate">
                Dokumen Akademik Publik
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup navigasi"
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onOpenCreateBucket}
            disabled={!isSupabaseConfigured || isInitializingDefaults}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Buat bucket</span>
          </button>

          <button
            type="button"
            onClick={onInitializeDefaults}
            disabled={!isSupabaseConfigured || isInitializingDefaults}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isInitializingDefaults ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span className="truncate">Menyiapkan...</span>
              </>
            ) : (
              <>
                <FolderPlus className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Inisialisasi Bucket & Folder Default</span>
              </>
            )}
          </button>

          {isInitializingDefaults && initStatusText && (
            <p className="text-[11px] text-teal-700 px-1 truncate">
              {initStatusText}
            </p>
          )}
        </div>
      </div>

      {/* Bucket List */}
      <div className="flex-1 overflow-y-auto p-3">
        <div className="flex items-center justify-between px-2 mb-2">
          <span className="text-xs font-semibold text-slate-500">
            Daftar Bucket
          </span>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {buckets.length}
          </span>
        </div>

        {!isSupabaseConfigured ? (
          <div className="px-3 py-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
            Koneksi Supabase belum diatur. Klik{' '}
            <button
              type="button"
              onClick={onOpenSettings}
              className="font-semibold text-teal-700 underline underline-offset-2 hover:text-teal-800 cursor-pointer"
            >
              Pengaturan Koneksi
            </button>{' '}
            untuk memasukkan URL proyek Supabase.
          </div>
        ) : isLoadingBuckets ? (
          <div className="space-y-2 px-1">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-12 rounded-lg bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : buckets.length === 0 ? (
          <div className="px-3 py-5 rounded-lg border border-dashed border-slate-300 text-center">
            <p className="text-xs text-slate-600 mb-2">
              Belum ada bucket di Supabase Storage.
            </p>
            <p className="text-[11px] text-slate-500">
              Gunakan tombol Inisialisasi Default atau Buat bucket baru di atas.
            </p>
          </div>
        ) : (
          <nav aria-label="Daftar bucket" className="space-y-1">
            {buckets.map((bucket) => {
              const isActive = activeBucket === bucket.name;
              return (
                <button
                  key={bucket.id}
                  type="button"
                  onClick={() => {
                    onSelectBucket(bucket.name);
                    onCloseMobile();
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors flex items-start gap-2.5 cursor-pointer border ${
                    isActive
                      ? 'bg-teal-50/90 border-teal-200 text-teal-950'
                      : 'bg-transparent border-transparent text-slate-700 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  <Database
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isActive ? 'text-teal-600' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm font-medium truncate ${
                          isActive ? 'text-teal-950 font-semibold' : 'text-slate-800'
                        }`}
                      >
                        {bucket.name}
                      </span>
                      <span
                        className={`text-xs font-mono tabular-nums shrink-0 ${
                          isActive ? 'text-teal-700 font-medium' : 'text-slate-400'
                        }`}
                      >
                        {bucket.fileCount}
                      </span>
                    </div>
                    {bucket.description ? (
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {bucket.description}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {bucket.public ? 'Akses publik' : 'Akses privat'} ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatBytes(bucket.totalSize)}
                        </span>
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* Bottom Summary & Connection Settings */}
      <div className="p-4 border-t border-slate-200 bg-slate-50/70 space-y-3">
        <div className="text-xs text-slate-600 leading-relaxed">
          <div className="font-medium text-slate-800">
            Total terpakai:{' '}
            <span className="font-mono tabular-nums text-teal-700 font-semibold">
              {formatBytes(totalBytes)}
            </span>{' '}
            di{' '}
            <span className="font-mono tabular-nums font-semibold">
              {buckets.length}
            </span>{' '}
            bucket
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full inline-flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Settings className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="truncate">Pengaturan Supabase</span>
          </span>
          <span
            className={`text-[11px] shrink-0 ${
              isSupabaseConfigured ? 'text-teal-700 font-medium' : 'text-amber-700 font-medium'
            }`}
          >
            {isSupabaseConfigured ? 'Terhubung' : 'Belum diatur'}
          </span>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>

      {/* Mobile Slide-Over Sidebar */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full shadow-xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
