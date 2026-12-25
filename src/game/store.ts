/** What this browser remembers between visits. Storage may be off: then nothing is remembered, and nothing breaks. */
export const store = {
  get(key: string): string | null { try { return localStorage.getItem(`three-tolls:${key}`) } catch { return null } },
  set(key: string, value: string): void { try { localStorage.setItem(`three-tolls:${key}`, value) } catch { /* As above. */ } },
  drop(key: string): void { try { localStorage.removeItem(`three-tolls:${key}`) } catch { /* As above. */ } },
  /** Something kept as JSON, or nothing if there is none or it cannot be read. */
  read(key: string): unknown { try { return JSON.parse(this.get(key) ?? 'null') ?? undefined } catch { return undefined } },
}
