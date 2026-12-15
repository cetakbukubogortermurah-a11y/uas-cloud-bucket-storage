import type { SupabaseClient } from '@supabase/supabase-js';
import {
  BUCKET_DESCRIPTION_MAP,
  DEFAULT_BUCKETS,
  INTERNAL_PLACEHOLDER_FILES,
} from '../constants/defaultBuckets';
import { getSupabaseClient } from '../lib/supabaseClient';
import type {
  BucketInfo,
  IndexedFileItem,
  StorageEntry,
} from '../types/storage';
import {
  getContentTypeForFile,
  getFileExtension,
  joinStoragePath,
} from '../utils/fileUtils';

function requireClient(): SupabaseClient {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'URL Supabase belum dikonfigurasi. Silakan isi VITE_SUPABASE_URL di Pengaturan Koneksi.'
    );
  }
  return client;
}

export function formatSupabaseError(error: unknown, fallback: string): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message: unknown }).message)
        : fallback;

  const lower = message.toLowerCase();
  if (lower.includes('row-level security') || lower.includes('violates row-level')) {
    return `Akses ditolak oleh kebijakan RLS Supabase Storage (${message}). Pastikan policy publik untuk storage.buckets & storage.objects sudah diaktifkan.`;
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return 'Gagal terhubung ke server Supabase. Periksa kembali URL proyek Supabase dan koneksi internet Anda.';
  }
  if (lower.includes('already exists') || lower.includes('duplicate')) {
    return `Data sudah ada di Supabase Storage (${message}).`;
  }
  return message || fallback;
}

async function listRawFolder(
  client: SupabaseClient,
  bucketName: string,
  path: string
) {
  const { data, error } = await client.storage.from(bucketName).list(path, {
    limit: 1000,
    offset: 0,
    sortBy: { column: 'name', order: 'asc' },
  });

  if (error) {
    throw new Error(formatSupabaseError(error, `Gagal membaca folder "${path || '/'}"`));
  }

  return data ?? [];
}

export async function listAllFilesInBucket(
  bucketName: string
): Promise<{ files: IndexedFileItem[]; rawObjectPaths: string[] }> {
  const client = requireClient();
  const files: IndexedFileItem[] = [];
  const rawObjectPaths: string[] = [];

  const queue: string[] = [''];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const currentPath = queue.shift()!;
    if (visited.has(currentPath)) continue;
    visited.add(currentPath);

    const items = await listRawFolder(client, bucketName, currentPath);

    for (const item of items) {
      if (!item.name) continue;
      const fullPath = joinStoragePath(currentPath, item.name);
      const isFolder = item.id === null && item.metadata === null;

      if (isFolder) {
        queue.push(fullPath);
        continue;
      }

      rawObjectPaths.push(fullPath);

      if (INTERNAL_PLACEHOLDER_FILES.has(item.name)) {
        continue;
      }

      const { data: urlData } = client.storage
        .from(bucketName)
        .getPublicUrl(fullPath);

      const size =
        typeof item.metadata?.size === 'number' ? item.metadata.size : 0;
      const mimeType =
        typeof item.metadata?.mimetype === 'string'
          ? item.metadata.mimetype
          : '';

      files.push({
        id: item.id,
        name: item.name,
        type: 'file',
        bucketName,
        fullPath,
        folderPath: currentPath,
        size,
        mimeType,
        extension: getFileExtension(item.name),
        createdAt: item.created_at ?? undefined,
        updatedAt: item.updated_at ?? undefined,
        publicUrl: urlData.publicUrl,
      });
    }
  }

  return { files, rawObjectPaths };
}

export async function listBucketsWithStats(): Promise<BucketInfo[]> {
  const client = requireClient();
  const { data: buckets, error } = await client.storage.listBuckets();

  if (error) {
    throw new Error(formatSupabaseError(error, 'Gagal mengambil daftar bucket dari Supabase Storage'));
  }

  const bucketList = buckets ?? [];

  const enriched = await Promise.all(
    bucketList.map(async (bucket) => {
      try {
        const { files } = await listAllFilesInBucket(bucket.name);
        const totalSize = files.reduce((sum, file) => sum + file.size, 0);
        return {
          id: bucket.id,
          name: bucket.name,
          public: bucket.public,
          created_at: bucket.created_at,
          updated_at: bucket.updated_at,
          fileCount: files.length,
          totalSize,
          description: BUCKET_DESCRIPTION_MAP[bucket.name],
        } satisfies BucketInfo;
      } catch {
        return {
          id: bucket.id,
          name: bucket.name,
          public: bucket.public,
          created_at: bucket.created_at,
          updated_at: bucket.updated_at,
          fileCount: 0,
          totalSize: 0,
          description: BUCKET_DESCRIPTION_MAP[bucket.name],
        } satisfies BucketInfo;
      }
    })
  );

  // Order default buckets naturally first, then alphabetical
  const defaultOrder = new Map(DEFAULT_BUCKETS.map((b, idx) => [b.name, idx]));
  enriched.sort((a, b) => {
    const orderA = defaultOrder.get(a.name);
    const orderB = defaultOrder.get(b.name);
    if (orderA !== undefined && orderB !== undefined) return orderA - orderB;
    if (orderA !== undefined) return -1;
    if (orderB !== undefined) return 1;
    return a.name.localeCompare(b.name);
  });

  return enriched;
}

export async function createBucket(bucketName: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.storage.createBucket(bucketName, {
    public: true,
  });

  if (error) {
    throw new Error(formatSupabaseError(error, `Gagal membuat bucket "${bucketName}"`));
  }
}

export async function deleteBucketSafely(bucketName: string): Promise<void> {
  const client = requireClient();

  // Attempt to empty bucket first so Supabase allows deletion
  const { error: emptyError } = await client.storage.emptyBucket(bucketName);
  if (emptyError) {
    // Fallback: manually enumerate & remove all raw objects including .keep files
    try {
      const { rawObjectPaths } = await listAllFilesInBucket(bucketName);
      if (rawObjectPaths.length > 0) {
        for (let i = 0; i < rawObjectPaths.length; i += 100) {
          const chunk = rawObjectPaths.slice(i, i + 100);
          const { error: removeErr } = await client.storage
            .from(bucketName)
            .remove(chunk);
          if (removeErr) {
            throw removeErr;
          }
        }
      }
    } catch (manualErr) {
      throw new Error(
        formatSupabaseError(manualErr, `Gagal mengosongkan isi bucket "${bucketName}"`)
      );
    }
  }

  const { error } = await client.storage.deleteBucket(bucketName);
  if (error) {
    throw new Error(formatSupabaseError(error, `Gagal menghapus bucket "${bucketName}"`));
  }
}

export async function listDirectory(
  bucketName: string,
  currentPath: string
): Promise<StorageEntry[]> {
  const client = requireClient();
  const rawItems = await listRawFolder(client, bucketName, currentPath);

  const folders: StorageEntry[] = [];
  const files: StorageEntry[] = [];

  for (const item of rawItems) {
    if (!item.name) continue;
    const isFolder = item.id === null && item.metadata === null;
    const fullPath = joinStoragePath(currentPath, item.name);

    if (isFolder) {
      folders.push({
        id: null,
        name: item.name,
        type: 'folder',
        fullPath,
        folderPath: currentPath,
        size: 0,
        mimeType: 'folder',
        extension: '',
        createdAt: item.created_at ?? undefined,
        updatedAt: item.updated_at ?? undefined,
      });
      continue;
    }

    if (INTERNAL_PLACEHOLDER_FILES.has(item.name)) {
      continue;
    }

    const { data: urlData } = client.storage
      .from(bucketName)
      .getPublicUrl(fullPath);

    files.push({
      id: item.id,
      name: item.name,
      type: 'file',
      fullPath,
      folderPath: currentPath,
      size: typeof item.metadata?.size === 'number' ? item.metadata.size : 0,
      mimeType:
        typeof item.metadata?.mimetype === 'string' ? item.metadata.mimetype : '',
      extension: getFileExtension(item.name),
      createdAt: item.created_at ?? undefined,
      updatedAt: item.updated_at ?? undefined,
      publicUrl: urlData.publicUrl,
    });
  }

  folders.sort((a, b) => a.name.localeCompare(b.name));
  files.sort((a, b) => a.name.localeCompare(b.name));

  return [...folders, ...files];
}

export async function createFolder(
  bucketName: string,
  currentPath: string,
  folderName: string
): Promise<void> {
  const client = requireClient();
  const folderPath = joinStoragePath(currentPath, folderName);
  const keepFilePath = joinStoragePath(folderPath, '.keep');

  const placeholder = new Blob([''], { type: 'text/plain' });
  const { error } = await client.storage
    .from(bucketName)
    .upload(keepFilePath, placeholder, {
      upsert: true,
      contentType: 'text/plain',
    });

  if (error) {
    throw new Error(formatSupabaseError(error, `Gagal membuat folder "${folderName}"`));
  }
}

export async function uploadFilesToPath(
  bucketName: string,
  currentPath: string,
  files: File[]
): Promise<{ uploaded: string[]; failed: { name: string; error: string }[] }> {
  const client = requireClient();
  const uploaded: string[] = [];
  const failed: { name: string; error: string }[] = [];

  for (const file of files) {
    const targetPath = joinStoragePath(currentPath, file.name);
    const { error } = await client.storage
      .from(bucketName)
      .upload(targetPath, file, {
        cacheControl: '3600',
        upsert: true,
        contentType: getContentTypeForFile(file),
      });

    if (error) {
      failed.push({
        name: file.name,
        error: formatSupabaseError(error, `Gagal mengunggah "${file.name}"`),
      });
    } else {
      uploaded.push(file.name);
    }
  }

  return { uploaded, failed };
}

export async function deleteFile(
  bucketName: string,
  fullPath: string
): Promise<void> {
  const client = requireClient();
  const { error } = await client.storage.from(bucketName).remove([fullPath]);

  if (error) {
    throw new Error(formatSupabaseError(error, `Gagal menghapus file "${fullPath}"`));
  }
}

export function getPublicFileUrl(
  bucketName: string,
  fullPath: string,
  downloadFilename?: string
): string {
  const client = requireClient();
  const { data } = client.storage.from(bucketName).getPublicUrl(
    fullPath,
    downloadFilename ? { download: downloadFilename } : undefined
  );
  return data.publicUrl;
}

export async function initializeDefaultAcademicBuckets(
  onProgress?: (status: string) => void
): Promise<{ createdBuckets: number; createdFolders: number }> {
  const client = requireClient();
  const { data: existingBuckets, error: listErr } =
    await client.storage.listBuckets();

  if (listErr) {
    throw new Error(
      formatSupabaseError(listErr, 'Gagal memeriksa daftar bucket yang ada')
    );
  }

  const existingNames = new Set((existingBuckets ?? []).map((b) => b.name));
  let createdBuckets = 0;
  let createdFolders = 0;

  for (const spec of DEFAULT_BUCKETS) {
    if (!existingNames.has(spec.name)) {
      onProgress?.(`Membuat bucket ${spec.name}...`);
      const { error: createErr } = await client.storage.createBucket(spec.name, {
        public: true,
      });
      if (createErr) {
        throw new Error(
          formatSupabaseError(createErr, `Gagal membuat bucket "${spec.name}"`)
        );
      }
      createdBuckets += 1;
    }

    onProgress?.(`Menyiapkan folder default di ${spec.name}...`);
    const rootItems = await listRawFolder(client, spec.name, '');
    const existingFolderNames = new Set(
      rootItems
        .filter((item) => item.id === null && item.metadata === null)
        .map((item) => item.name)
    );

    for (const folder of spec.folders) {
      if (!existingFolderNames.has(folder)) {
        await createFolder(spec.name, '', folder);
        createdFolders += 1;
      }
    }
  }

  return { createdBuckets, createdFolders };
}
