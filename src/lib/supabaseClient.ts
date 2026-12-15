import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_PUBLISHABLE_KEY } from '../constants/defaultBuckets';
import type { SupabaseConfig } from '../types/storage';

const STORAGE_URL_KEY = 'academic_bucket_supabase_url';
const STORAGE_ANON_KEY = 'academic_bucket_supabase_key';

export function getStoredSupabaseOverrides(): { url: string; key: string } {
  try {
    return {
      url: localStorage.getItem(STORAGE_URL_KEY)?.trim() ?? '',
      key: localStorage.getItem(STORAGE_ANON_KEY)?.trim() ?? '',
    };
  } catch {
    return { url: '', key: '' };
  }
}

export function saveSupabaseOverrides(url: string, key: string): void {
  try {
    const cleanUrl = url.trim().replace(/\/+$/, '');
    const cleanKey = key.trim();

    if (cleanUrl) {
      localStorage.setItem(STORAGE_URL_KEY, cleanUrl);
    } else {
      localStorage.removeItem(STORAGE_URL_KEY);
    }

    if (cleanKey) {
      localStorage.setItem(STORAGE_ANON_KEY, cleanKey);
    } else {
      localStorage.removeItem(STORAGE_ANON_KEY);
    }
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function clearSupabaseOverrides(): void {
  try {
    localStorage.removeItem(STORAGE_URL_KEY);
    localStorage.removeItem(STORAGE_ANON_KEY);
  } catch {
    // Ignore errors
  }
}

export function resolveSupabaseConfig(): SupabaseConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
  const envAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';
  const envPubKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ?? '';
  const envKey = envAnonKey || envPubKey;

  const stored = getStoredSupabaseOverrides();

  const resolvedUrl = (stored.url || envUrl).replace(/\/+$/, '');
  const resolvedKey = stored.key || envKey || DEFAULT_PUBLISHABLE_KEY;

  return {
    url: resolvedUrl,
    key: resolvedKey,
    source: {
      url: stored.url ? 'localStorage' : envUrl ? 'env' : 'unset',
      key: stored.key ? 'localStorage' : envKey ? 'env' : 'default',
    },
  };
}

export function isValidSupabaseUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

export function getSupabaseClient(): SupabaseClient | null {
  const config = resolveSupabaseConfig();
  if (!isValidSupabaseUrl(config.url) || !config.key) {
    return null;
  }

  const signature = `${config.url}::${config.key}`;
  if (!cachedClient || cachedSignature !== signature) {
    cachedClient = createClient(config.url, config.key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedSignature = signature;
  }

  return cachedClient;
}
