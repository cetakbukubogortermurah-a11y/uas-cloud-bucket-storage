import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CreateBucketModal,
  CreateFolderModal,
  DeleteBucketModal,
  DeleteFileModal,
  FilePreviewModal,
  SupabaseSettingsModal,
} from './components/Modals';
import { Sidebar } from './components/Sidebar';
import { StorageWorkspace } from './components/StorageWorkspace';
import { isValidSupabaseUrl, resolveSupabaseConfig } from './lib/supabaseClient';
import {
  createBucket,
  createFolder,
  deleteBucketSafely,
  deleteFile,
  initializeDefaultAcademicBuckets,
  listAllFilesInBucket,
  listBucketsWithStats,
  listDirectory,
  uploadFilesToPath,
} from './services/storageService';
import type {
  BucketInfo,
  IndexedFileItem,
  StorageEntry,
  ToastMessage,
} from './types/storage';
import { validateUploadFiles } from './utils/fileUtils';

export default function App() {
  const [configVersion, setConfigVersion] = useState(0);
  const resolvedConfig = useMemo(
    () => resolveSupabaseConfig(),
    [configVersion]
  );
  const isSupabaseConfigured = isValidSupabaseUrl(resolvedConfig.url);

  // Buckets & active navigation
  const [buckets, setBuckets] = useState<BucketInfo[]>([]);
  const [activeBucket, setActiveBucket] = useState<string | null>(null);
  const [currentPath, setCurrentPath] = useState('');
  const [isLoadingBuckets, setIsLoadingBuckets] = useState(false);

  // Directory entries
  const [entries, setEntries] = useState<StorageEntry[]>([]);
  const [isLoadingEntries, setIsLoadingEntries] = useState(false);
  const [directoryError, setDirectoryError] = useState<string | null>(null);

  // Search & cached recursive file index
  const [searchQuery, setSearchQuery] = useState('');
  const [searchAllBuckets, setSearchAllBuckets] = useState(false);
  const [fileIndexByBucket, setFileIndexByBucket] = useState<
    Record<string, IndexedFileItem[]>
  >({});
  const [isSearchingIndex, setIsSearchingIndex] = useState(false);

  // Operations & modals
  const [isUploading, setIsUploading] = useState(false);
  const [isInitializingDefaults, setIsInitializingDefaults] = useState(false);
  const [initStatusText, setInitStatusText] = useState('');
  const [rejectedNotices, setRejectedNotices] = useState<
    { name: string; reason: string }[]
  >([]);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [createBucketOpen, setCreateBucketOpen] = useState(false);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [deleteBucketOpen, setDeleteBucketOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [fileToDelete, setFileToDelete] = useState<{
    bucketName: string;
    fullPath: string;
    name: string;
  } | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{
    bucketName: string;
    file: StorageEntry;
  } | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (
      type: ToastMessage['type'],
      title: string,
      description?: string
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const loadBuckets = useCallback(
    async (preferredBucket?: string | null) => {
      if (!isSupabaseConfigured) {
        setBuckets([]);
        setActiveBucket(null);
        return;
      }

      setIsLoadingBuckets(true);
      try {
        const list = await listBucketsWithStats();
        setBuckets(list);

        setActiveBucket((prev) => {
          const candidate =
            preferredBucket !== undefined ? preferredBucket : prev;
          if (candidate && list.some((b) => b.name === candidate)) {
            return candidate;
          }
          return list.length > 0 ? list[0].name : null;
        });
      } catch (err) {
        pushToast(
          'error',
          'Gagal memuat bucket',
          err instanceof Error ? err.message : undefined
        );
      } finally {
        setIsLoadingBuckets(false);
      }
    },
    [isSupabaseConfigured, pushToast]
  );

  const loadCurrentDirectory = useCallback(
    async (bucket: string | null, path: string) => {
      if (!isSupabaseConfigured || !bucket) {
        setEntries([]);
        setDirectoryError(null);
        return;
      }

      setIsLoadingEntries(true);
      setDirectoryError(null);
      try {
        const list = await listDirectory(bucket, path);
        setEntries(list);
      } catch (err) {
        setDirectoryError(
          err instanceof Error ? err.message : 'Gagal membaca direktori.'
        );
      } finally {
        setIsLoadingEntries(false);
      }
    },
    [isSupabaseConfigured]
  );

  useEffect(() => {
    loadBuckets();
  }, [loadBuckets]);

  useEffect(() => {
    loadCurrentDirectory(activeBucket, currentPath);
  }, [activeBucket, currentPath, loadCurrentDirectory]);

  // Build recursive file index when user searches
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed || !isSupabaseConfigured) return;

    const targetBuckets = searchAllBuckets
      ? buckets.map((b) => b.name)
      : activeBucket
        ? [activeBucket]
        : [];

    const missingBuckets = targetBuckets.filter(
      (bName) => !fileIndexByBucket[bName]
    );
    if (missingBuckets.length === 0) return;

    let cancelled = false;
    setIsSearchingIndex(true);

    Promise.all(
      missingBuckets.map(async (bName) => {
        try {
          const { files } = await listAllFilesInBucket(bName);
          return [bName, files] as const;
        } catch {
          return [bName, [] as IndexedFileItem[]] as const;
        }
      })
    ).then((results) => {
      if (cancelled) return;
      setFileIndexByBucket((prev) => {
        const next = { ...prev };
        for (const [bName, files] of results) {
          next[bName] = files;
        }
        return next;
      });
      setIsSearchingIndex(false);
    });

    return () => {
      cancelled = true;
    };
  }, [
    searchQuery,
    searchAllBuckets,
    activeBucket,
    buckets,
    fileIndexByBucket,
    isSupabaseConfigured,
  ]);

  const invalidateBucketIndex = useCallback((bucketName?: string) => {
    if (!bucketName) {
      setFileIndexByBucket({});
    } else {
      setFileIndexByBucket((prev) => {
        const next = { ...prev };
        delete next[bucketName];
        return next;
      });
    }
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const scopeBuckets = searchAllBuckets
      ? buckets.map((b) => b.name)
      : activeBucket
        ? [activeBucket]
        : [];

    const aggregated: IndexedFileItem[] = [];
    for (const bName of scopeBuckets) {
      const files = fileIndexByBucket[bName] ?? [];
      for (const file of files) {
        if (file.name.toLowerCase().includes(q)) {
          aggregated.push(file);
        }
      }
    }

    return aggregated.sort((a, b) => a.name.localeCompare(b.name));
  }, [searchQuery, searchAllBuckets, buckets, activeBucket, fileIndexByBucket]);

  function handleSelectBucket(bucketName: string) {
    setActiveBucket(bucketName);
    setCurrentPath('');
    setRejectedNotices([]);
  }

  async function handleCreateBucket(bucketName: string) {
    await createBucket(bucketName);
    invalidateBucketIndex();
    await loadBuckets(bucketName);
    setCurrentPath('');
    pushToast('success', 'Bucket berhasil dibuat', `Bucket "${bucketName}" siap digunakan.`);
  }

  async function handleCreateFolder(folderName: string) {
    if (!activeBucket) return;
    await createFolder(activeBucket, currentPath, folderName);
    await loadCurrentDirectory(activeBucket, currentPath);
    pushToast('success', 'Folder berhasil dibuat', `Folder "${folderName}" telah ditambahkan.`);
  }

  async function handleDeleteBucket(bucketName: string) {
    await deleteBucketSafely(bucketName);
    invalidateBucketIndex(bucketName);
    setCurrentPath('');
    await loadBuckets(null);
    pushToast('success', 'Bucket dihapus', `Bucket "${bucketName}" telah dihapus permanen.`);
  }

  async function handleDeleteFile(bucketName: string, fullPath: string) {
    await deleteFile(bucketName, fullPath);
    invalidateBucketIndex(bucketName);
    await Promise.all([
      loadBuckets(activeBucket),
      loadCurrentDirectory(activeBucket, currentPath),
    ]);
    pushToast('success', 'File dihapus', 'Dokumen telah dihapus dari Supabase Storage.');
  }

  async function handleFilesSelected(rawFiles: FileList | File[]) {
    if (!activeBucket) return;
    const { validFiles, rejectedFiles } = validateUploadFiles(rawFiles);

    if (rejectedFiles.length > 0) {
      setRejectedNotices(
        rejectedFiles.map((r) => ({ name: r.file.name, reason: r.reason }))
      );
      pushToast(
        'warning',
        `${rejectedFiles.length} file ditolak`,
        'Hanya format PDF, DOCX, XLSX, dan JPG/JPEG yang diizinkan.'
      );
    } else {
      setRejectedNotices([]);
    }

    if (validFiles.length === 0) return;

    setIsUploading(true);
    try {
      const { uploaded, failed } = await uploadFilesToPath(
        activeBucket,
        currentPath,
        validFiles
      );

      invalidateBucketIndex(activeBucket);
      await Promise.all([
        loadBuckets(activeBucket),
        loadCurrentDirectory(activeBucket, currentPath),
      ]);

      if (uploaded.length > 0) {
        pushToast(
          'success',
          `${uploaded.length} file berhasil diunggah`,
          `Tersimpan di ${activeBucket}${currentPath ? `/${currentPath}` : '/'}`
        );
      }
      if (failed.length > 0) {
        pushToast(
          'error',
          `${failed.length} file gagal diunggah`,
          failed[0].error
        );
      }
    } catch (err) {
      pushToast(
        'error',
        'Gagal mengunggah file',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setIsUploading(false);
    }
  }

  async function handleInitializeDefaults() {
    if (!isSupabaseConfigured) {
      setSettingsOpen(true);
      return;
    }

    setIsInitializingDefaults(true);
    setInitStatusText('Memeriksa bucket default...');
    try {
      const { createdBuckets, createdFolders } =
        await initializeDefaultAcademicBuckets((status) => {
          setInitStatusText(status);
        });

      invalidateBucketIndex();
      await loadBuckets(activeBucket || 'bucket-akademik');
      await loadCurrentDirectory(
        activeBucket || 'bucket-akademik',
        currentPath
      );

      pushToast(
        'success',
        'Inisialisasi default selesai',
        createdBuckets === 0 && createdFolders === 0
          ? 'Seluruh 5 bucket dan folder default sudah tersedia.'
          : `${createdBuckets} bucket baru dan ${createdFolders} folder default berhasil disiapkan.`
      );
    } catch (err) {
      pushToast(
        'error',
        'Gagal inisialisasi default',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setIsInitializingDefaults(false);
      setInitStatusText('');
    }
  }

  function handleSettingsSaved() {
    invalidateBucketIndex();
    setConfigVersion((v) => v + 1);
    setCurrentPath('');
    pushToast(
      'info',
      'Konfigurasi Supabase diperbarui',
      'Menghubungkan ulang ke proyek Supabase...'
    );
  }

  const uploadTargetLabel = activeBucket
    ? currentPath
      ? `${activeBucket}/${currentPath}`
      : activeBucket
    : '';

  const activeBucketInfo = buckets.find((b) => b.name === activeBucket);

  return (
    <div className="h-screen w-full overflow-hidden flex bg-slate-50 text-slate-900">
      <Sidebar
        buckets={buckets}
        activeBucket={activeBucket}
        isLoadingBuckets={isLoadingBuckets}
        isInitializingDefaults={isInitializingDefaults}
        initStatusText={initStatusText}
        isSupabaseConfigured={isSupabaseConfigured}
        isOpenMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectBucket={handleSelectBucket}
        onOpenCreateBucket={() => setCreateBucketOpen(true)}
        onInitializeDefaults={handleInitializeDefaults}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <StorageWorkspace
        isSupabaseConfigured={isSupabaseConfigured}
        buckets={buckets}
        activeBucket={activeBucket}
        currentPath={currentPath}
        entries={entries}
        isLoadingEntries={isLoadingEntries}
        directoryError={directoryError}
        searchQuery={searchQuery}
        searchAllBuckets={searchAllBuckets}
        searchResults={searchResults}
        isSearchingIndex={isSearchingIndex}
        isUploading={isUploading}
        uploadTargetLabel={uploadTargetLabel}
        rejectedNotices={rejectedNotices}
        onDismissRejected={() => setRejectedNotices([])}
        onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onNavigateBreadcrumb={(path) => setCurrentPath(path)}
        onEnterFolder={(folderFullPath) => setCurrentPath(folderFullPath)}
        onJumpToLocation={(bucketName, folderPath) => {
          setActiveBucket(bucketName);
          setCurrentPath(folderPath);
          setSearchQuery('');
        }}
        onRefresh={() => {
          invalidateBucketIndex();
          loadBuckets(activeBucket);
          loadCurrentDirectory(activeBucket, currentPath);
        }}
        onSearchQueryChange={setSearchQuery}
        onToggleSearchAllBuckets={setSearchAllBuckets}
        onOpenCreateFolder={() => setCreateFolderOpen(true)}
        onOpenDeleteBucket={() => setDeleteBucketOpen(true)}
        onFilesSelected={handleFilesSelected}
        onPreviewFile={(bucketName, file) =>
          setPreviewTarget({ bucketName, file })
        }
        onRequestDeleteFile={(bucketName, file) =>
          setFileToDelete({
            bucketName,
            fullPath: file.fullPath,
            name: file.name,
          })
        }
        onInitializeDefaults={handleInitializeDefaults}
        isInitializingDefaults={isInitializingDefaults}
      />

      {/* Modals */}
      <CreateBucketModal
        open={createBucketOpen}
        onClose={() => setCreateBucketOpen(false)}
        onCreate={handleCreateBucket}
      />

      <CreateFolderModal
        open={createFolderOpen}
        bucketName={activeBucket ?? ''}
        currentPath={currentPath}
        onClose={() => setCreateFolderOpen(false)}
        onCreate={handleCreateFolder}
      />

      <DeleteBucketModal
        open={deleteBucketOpen}
        bucketName={activeBucket}
        fileCount={activeBucketInfo?.fileCount ?? 0}
        onClose={() => setDeleteBucketOpen(false)}
        onConfirm={handleDeleteBucket}
      />

      <DeleteFileModal
        open={Boolean(fileToDelete)}
        file={fileToDelete}
        onClose={() => setFileToDelete(null)}
        onConfirm={handleDeleteFile}
      />

      <SupabaseSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSaved={handleSettingsSaved}
      />

      <FilePreviewModal
        open={Boolean(previewTarget)}
        bucketName={previewTarget?.bucketName ?? ''}
        file={previewTarget?.file ?? null}
        onClose={() => setPreviewTarget(null)}
      />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        >
          {toasts.map((toast) => {
            const colorStyles =
              toast.type === 'success'
                ? 'bg-white border-teal-200 text-slate-900'
                : toast.type === 'error'
                  ? 'bg-white border-rose-200 text-slate-900'
                  : toast.type === 'warning'
                    ? 'bg-white border-amber-200 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-900';

            const IconComp =
              toast.type === 'success'
                ? CheckCircle2
                : toast.type === 'info'
                  ? Info
                  : AlertCircle;

            const iconColor =
              toast.type === 'success'
                ? 'text-teal-600'
                : toast.type === 'error'
                  ? 'text-rose-600'
                  : toast.type === 'warning'
                    ? 'text-amber-600'
                    : 'text-slate-600';

            return (
              <div
                key={toast.id}
                className={`pointer-events-auto rounded-xl border shadow-lg p-3.5 flex items-start gap-3 ${colorStyles}`}
              >
                <IconComp className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-900">
                    {toast.title}
                  </div>
                  {toast.description && (
                    <div className="text-xs text-slate-600 mt-0.5 leading-relaxed break-words">
                      {toast.description}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setToasts((prev) => prev.filter((t) => t.id !== toast.id))
                  }
                  aria-label="Tutup notifikasi"
                  className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
