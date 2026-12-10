/**
 * Vite's `?raw` suffix, for reading a migration's SQL as a string.
 * Declared so `tsc --noEmit` agrees with the bundler.
 */
declare module '*?raw' {
  const content: string;
  export default content;
}

/**
 * The one Vite environment flag the client reads (`ui/pwa.ts`). Declared rather
 * than importing `vite/client`, which would put Vite's whole environment surface
 * in the app's type space.
 */
interface ImportMetaEnv {
  readonly PROD: boolean;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
