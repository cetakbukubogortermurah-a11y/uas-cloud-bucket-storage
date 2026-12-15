export interface SupabaseConfig {
  url: string;
  key: string;
  source: {
    url: 'env' | 'localStorage' | 'unset';
    key: 'env' | 'localStorage' | 'default';
  };
}

export interface BucketInfo {
  id: string;
  name: string;
  public: boolean;
  created_at?: string;
  updated_at?: string;
  fileCount: number;
  totalSize: number;
  description?: string;
}

export interface StorageEntry {
  id: string | null;
  name: string;
  type: 'folder' | 'file';
  fullPath: string;
  folderPath: string;
  size: number;
  mimeType: string;
  extension: string;
  createdAt?: string;
  updatedAt?: string;
  publicUrl?: string;
}

export interface IndexedFileItem extends StorageEntry {
  type: 'file';
  bucketName: string;
}

export interface DefaultBucketSpec {
  name: string;
  description: string;
  folders: string[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

export interface UploadValidationResult {
  validFiles: File[];
  rejectedFiles: { file: File; reason: string }[];
}
