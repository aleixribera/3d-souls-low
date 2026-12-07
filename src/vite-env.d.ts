/// <reference types="vite/client" />
declare module 'virtual:suites' {
  /** The in-page test suites' script URL (dev server), null in a build. */
  const url: string | null;
  export default url;
}
