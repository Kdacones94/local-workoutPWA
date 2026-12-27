/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_ENV?: 'development' | 'staging' | 'production';
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_ENABLE_COMPANION_SYNC?: 'true' | 'false';
  readonly VITE_DEFAULT_UNIT?: 'lbs' | 'kg';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
