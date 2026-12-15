/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_MODE: string
  /** Backend domain, no trailing slash or path (e.g. http://localhost:3000). */
  readonly VITE_API_DOMAIN: string
  /** Shared path prefix, no leading/trailing slashes (e.g. api). */
  readonly VITE_API_PREFIX: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
