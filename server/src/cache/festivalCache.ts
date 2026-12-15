export interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  version: number;
}

class FestivalCache {
  private entry: CacheEntry<unknown> | null = null;
  private version = 1;
  private readonly ttlMs: number;

  constructor(ttlMs = 30_000) {
    this.ttlMs = ttlMs;
  }

  get<T>(): T | null {
    if (!this.entry) return null;
    if (Date.now() > this.entry.expiresAt) {
      this.entry = null;
      return null;
    }
    return this.entry.value as T;
  }

  set<T>(value: T): void {
    this.entry = {
      value,
      expiresAt: Date.now() + this.ttlMs,
      version: this.version,
    };
  }

  invalidate(): void {
    this.entry = null;
    this.version += 1;
  }

  getVersion(): number {
    return this.version;
  }
}

export const festivalCache = new FestivalCache(30_000);

export function invalidateFestivalCache(): void {
  festivalCache.invalidate();
}
