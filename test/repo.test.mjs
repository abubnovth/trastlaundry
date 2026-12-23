import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile())
  .map((d) => join(d.parentPath, d.name).slice(root.length))
  .filter((f) => !/^(node_modules|_site|\.git)\//.test(f));
const own = files.filter((f) => /\.(mjs|json|md|css|yml|txt)$|LICENSE$|\.gitignore$/.test(f) && !/^(package-lock\.json|site\/fonts\/OFL-\w+\.txt|test\/\w+\.test\.mjs)$/.test(f));

const scan = (pattern) => own.flatMap((f) => [...readFileSync(join(root, f), 'utf8').matchAll(pattern)].map((m) => `${f}: ${m[0].slice(0, 60)}`));

test('no emails, local paths or keys in the repository', () => {
  assert.ok(own.length > 12);
  assert.deepEqual(scan(/[\w.+-]+@[\w-]+\.[a-z]{2,}\b/gi), []);
  assert.deepEqual(scan(/(?<![\w.:/])\/(home|root|Users)\/|[A-Z]:\\Users/g), []);
  assert.deepEqual(scan(/gh[pousr]_\w{20,}|github_pat_\w+|AKIA[0-9A-Z]{16}|AIza[\w-]{30,}|sk-[\w-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY/g), []);
});

test('the review export stays out of the repository', () => {
  assert.deepEqual(files.filter((f) => /reviews.*\.json$/i.test(f)), []);
});

test('the only phone number is the WhatsApp one', () => {
  const numbers = scan(/\+?62[\d ]{9,}\d|\+\d[\d ()-]{8,}\d/g).map((s) => s.split(': ')[1].replace(/\D/g, ''));
  assert.deepEqual([...new Set(numbers)], ['628133917634']);
});

test('no emoji', () => {
  assert.deepEqual(scan(/\p{Extended_Pictographic}(?<![©®™])/gu), []);
});

test('images carry no EXIF, XMP or IPTC data', async () => {
  const images = files.filter((f) => /\.(webp|png|jpe?g)$/.test(f));
  assert.ok(images.length > 8);
  for (const f of images) {
    const { exif, xmp, iptc } = await sharp(join(root, f)).metadata();
    assert.ok(!exif && !xmp && !iptc, f);
  }
});
