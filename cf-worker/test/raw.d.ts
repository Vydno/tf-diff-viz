/** Vite's `?raw` imports: a file as text. */
declare module "*?raw" {
  const text: string;
  export default text;
}

/** Vite's `import.meta.glob`, in the one form the tests use. */
interface ImportMeta {
  glob(pattern: string, options: { query: "?raw"; import: "default"; eager: true }): Record<string, string>;
}
