/**
 * Collects the keys asked for in one tick and loads them with one query,
 * so a page of 20 orders does not run 20 queries for its items.
 */
export class Batch<V> {
  private waiting: Map<string, Promise<Map<string, V>>> = new Map();
  private keys: string[] = [];
  private flight: Promise<Map<string, V>> | null = null;

  constructor(private readonly loadAll: (keys: readonly string[]) => Promise<Map<string, V>>) {}

  async load(key: string): Promise<V | undefined> {
    let batch = this.waiting.get(key);
    if (!batch) {
      this.keys.push(key);
      this.flight ??= new Promise<void>((resolve) => setImmediate(resolve)).then(() => {
        const keys = this.keys;
        this.keys = [];
        this.flight = null;
        return this.loadAll(keys);
      });
      batch = this.flight;
      this.waiting.set(key, batch);
    }
    return (await batch).get(key);
  }
}
