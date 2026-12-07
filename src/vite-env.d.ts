/// <reference types="vite/client" />
declare module 'virtual:legacy' {
  const urls: { game: string; engine: string; dev: string | null };
  export default urls;
}
