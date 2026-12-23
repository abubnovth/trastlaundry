// Serves _site/ under the same sub-path as GitHub Pages: node scripts/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };

export function serve({ dir = fileURLToPath(new URL('../_site', import.meta.url)), path = '/trastlaundry/', port = 0 } = {}) {
  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    const send = async (file, status) => {
      const body = await readFile(join(dir, normalize(file)));
      res.writeHead(status, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    };
    try {
      if (!pathname.startsWith(path)) throw new Error('outside the site');
      const file = decodeURIComponent(pathname.slice(path.length));
      await send(file === '' || file.endsWith('/') ? `${file}index.html` : file, 200);
    } catch {
      await send('404.html', 404).catch(() => res.writeHead(404).end());
    }
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ url: `http://localhost:${server.address().port}${path}`, close: () => server.close() })));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) console.log((await serve({ port: Number(process.argv[2] ?? 4173) })).url);
