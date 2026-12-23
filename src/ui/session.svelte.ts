import type { EngineEvent, Output } from '../lib/engine';
import type { ErrorCode } from '../lib/errors';
import { detectKind, type FileKind } from '../lib/files';
import { parseRecipe, type Recipe } from '../lib/recipe';

export interface Item {
  id: number;
  file: File;
  kind: FileKind;
  thumb?: string;
}

export interface Job {
  id: number;
  name: string;
  before: number;
  status: 'waiting' | 'working' | 'done' | 'error';
  page?: number;
  total?: number;
  outputs: Output[];
  code?: ErrorCode;
  /** Name of the file that made a merge fail. */
  culprit?: string;
}

const PREVIEWABLE: FileKind[] = ['jpg', 'png', 'webp', 'avif', 'gif', 'bmp', 'svg'];

class Session {
  items = $state<Item[]>([]);
  jobs = $state<Job[]>([]);
  /** The recipe that produced the current jobs. */
  recipe = $state<Recipe | null>(null);
  /** A recipe from a shared link. It runs as soon as files arrive. */
  linked = $state(parseRecipe(location.search));
  limit = $state(parseRecipe(location.search)?.maxBytes ?? 2_000_000);
  running = $state(false);
  notice = $state('');
  /** Shown on the receipt when nothing could be converted at all. */
  problem = $state('');

  known = $derived(this.items.filter((item) => item.kind !== 'unknown'));
  finished = $derived(this.jobs.filter((job) => job.status === 'done' || job.status === 'error'));

  #nextId = 0;
  #controller: AbortController | undefined;

  async add(files: Iterable<File>): Promise<void> {
    const list = [...files];
    if (list.length === 0) return;
    if (this.running) {
      this.notice = 'Proses masih berjalan. Tunggu sampai selesai atau batalkan.';
      return;
    }
    const added = await Promise.all(
      list.map(async (file): Promise<Item> => {
        // A file that cannot be read at all is listed as unknown.
        const kind = await detectKind(file).catch((): FileKind => 'unknown');
        const thumb = PREVIEWABLE.includes(kind) ? URL.createObjectURL(file) : undefined;
        return { id: this.#nextId++, file, kind, thumb };
      }),
    );
    this.items.push(...added);
    this.#clearResults();
    this.notice = `${added.length} file ditambahkan.`;
    if (this.linked && this.known.length > 0) await this.run(this.linked);
  }

  remove(id: number): void {
    const index = this.items.findIndex((item) => item.id === id);
    const [item] = index < 0 ? [] : this.items.splice(index, 1);
    if (!item) return;
    if (item.thumb) URL.revokeObjectURL(item.thumb);
    this.#clearResults();
    this.notice = `${item.file.name} dihapus dari daftar.`;
  }

  move(id: number, step: -1 | 1): void {
    const from = this.items.findIndex((item) => item.id === id);
    const to = from + step;
    const item = this.items[from];
    const other = this.items[to];
    if (!item || !other) return;
    this.items[from] = other;
    this.items[to] = item;
    this.#clearResults();
    this.notice = `${item.file.name} sekarang nomor ${to + 1} dari ${this.items.length}.`;
  }

  clear(): void {
    for (const item of this.items) if (item.thumb) URL.revokeObjectURL(item.thumb);
    this.items = [];
    this.#clearResults();
    this.notice = 'Semua file dihapus dari daftar.';
  }

  dropLinked(): void {
    this.linked = null;
    history.replaceState(null, '', location.pathname);
    this.notice = 'Pengaturan dari link diabaikan.';
  }

  cancel(): void {
    this.#controller?.abort();
  }

  async run(recipe: Recipe): Promise<void> {
    const sources = this.known;
    if (this.running || sources.length === 0) return;

    const merged = recipe.to === 'pdf';
    const waiting = (id: number, name: string, before: number): Job => ({
      id,
      name,
      before,
      status: 'waiting',
      outputs: [],
    });
    this.jobs = merged
      ? [
          waiting(
            -1,
            sources.length === 1 ? (sources[0]?.file.name ?? 'PDF') : `${sources.length} file`,
            sources.reduce((sum, { file }) => sum + file.size, 0),
          ),
        ]
      : sources.map(({ id, file }) => waiting(id, file.name, file.size));
    this.recipe = recipe;
    this.problem = '';
    this.running = true;
    this.notice = 'Proses dimulai.';
    const controller = new AbortController();
    this.#controller = controller;

    try {
      const { convert } = await import('../lib/engine');
      await convert(
        sources.map(({ file }) => file),
        recipe,
        (event) => this.#apply(event, sources),
        controller.signal,
      );
      const failed = this.jobs.filter((job) => job.status === 'error').length;
      if (controller.signal.aborted) this.notice = 'Dibatalkan.';
      else if (failed > 0)
        this.notice = `Selesai, ${failed} gagal. Lihat penyebabnya di bagian hasil.`;
      else this.notice = 'Selesai. Hasil siap diunduh.';
    } catch (error) {
      console.error(error);
      this.jobs = [];
      this.problem =
        'Lempar gagal dimuat sepenuhnya. Periksa koneksi internet, lalu muat ulang halaman.';
    } finally {
      this.running = false;
    }
  }

  #apply(event: EngineEvent, sources: Item[]): void {
    const job = this.jobs[Math.max(event.index, 0)];
    if (!job) return;
    if (event.type === 'start') job.status = 'working';
    else if (event.type === 'page') {
      job.page = event.page;
      job.total = event.total;
    } else if (event.type === 'done') {
      job.status = 'done';
      job.outputs = event.outputs;
    } else {
      job.status = 'error';
      job.code = event.code;
      if (event.source !== undefined) job.culprit = sources[event.source]?.file.name;
    }
    if (job.status !== 'working') {
      this.notice = `${this.finished.length} dari ${this.jobs.length} selesai.`;
    }
  }

  #clearResults(): void {
    this.jobs = [];
    this.recipe = null;
  }
}

export const session = new Session();
