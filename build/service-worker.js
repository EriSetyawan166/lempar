import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

function listFiles(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

/** Writes dist/sw.js with the list of built files, so the site opens without a network. */
export function serviceWorker() {
  let outDir = 'dist';
  return {
    name: 'lempar:service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const hash = createHash('sha256');
      const urls = [];
      for (const path of listFiles(outDir).sort()) {
        const url = `/${relative(outDir, path).split(sep).join('/')}`;
        if (url === '/sw.js') continue;
        hash.update(url).update(readFileSync(path));
        // pdf.js font maps are large and rarely needed, so they are cached on first use.
        // The multithreaded codecs (_mt) need cross-origin isolation, which this site does not use.
        if (!url.startsWith('/pdfjs/') && !url.includes('_mt'))
          urls.push(url === '/index.html' ? '/' : url);
      }
      const source = readFileSync('build/sw.template.js', 'utf8')
        .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12)))
        .replace("'__PRECACHE__'", JSON.stringify(urls));
      writeFileSync(join(outDir, 'sw.js'), source);
    },
  };
}
