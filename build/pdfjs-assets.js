import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = 'node_modules/pdfjs-dist';
const FOLDERS = ['cmaps', 'standard_fonts', 'wasm'];

/** Serves the font maps and decoders that pdf.js loads on demand under /pdfjs/. */
export function pdfjsAssets() {
  return {
    name: 'lempar:pdfjs-assets',
    configureServer(server) {
      server.middlewares.use('/pdfjs', (req, res, next) => {
        const [, folder, file] = (req.url ?? '').split('?')[0].split('/');
        if (!FOLDERS.includes(folder) || !readdirSync(join(ROOT, folder)).includes(file)) {
          return next();
        }
        if (file.endsWith('.wasm')) res.setHeader('Content-Type', 'application/wasm');
        if (file.endsWith('.js')) res.setHeader('Content-Type', 'text/javascript');
        res.end(readFileSync(join(ROOT, folder, file)));
      });
    },
    generateBundle() {
      for (const folder of FOLDERS) {
        for (const file of readdirSync(join(ROOT, folder))) {
          this.emitFile({
            type: 'asset',
            fileName: `pdfjs/${folder}/${file}`,
            source: readFileSync(join(ROOT, folder, file)),
          });
        }
      }
    },
  };
}
