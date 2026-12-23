import { type AsyncZippable, zip } from 'fflate';
import type { Output } from './engine';
import { uniqueNames } from './files';

export function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // The browser needs the address until the download has started.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function zipOutputs(outputs: Output[]): Promise<Blob> {
  const names = uniqueNames(outputs.map((output) => output.name));
  const entries: AsyncZippable = {};
  for (const [index, output] of outputs.entries()) {
    const bytes = new Uint8Array(await output.blob.arrayBuffer());
    // The formats are compressed already; level 0 saves time and costs almost nothing.
    entries[names[index] ?? output.name] = [bytes, { level: 0 }];
  }
  return new Promise((resolve, reject) => {
    zip(entries, (error, data) =>
      error ? reject(error) : resolve(new Blob([data.slice()], { type: 'application/zip' })),
    );
  });
}
