/** Build constants, set in vite.config.ts. */
declare const __APP_NAME__: string;
declare const __APP_VERSION__: string;
declare const __DIAGNOSTICS__: boolean;

/** Made by scripts/content/plugin.ts for test builds: which items are approved, and which are drafts. */
declare module 'virtual:content-review' {
  const items: import('./core/content/approval').ItemState[];
  export default items;
}
