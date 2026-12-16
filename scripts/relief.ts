// A hillshade image per country for the revealed map, from Terrain Tiles on
// AWS (Terrarium PNGs: SRTM, GMTED2010, ETOPO1 and others).
//
//   node scripts/relief.ts [--count]
//
// writes public/img/relief/<ISO>.webp. Tiles are cached in
// pipeline/cache/terrain (not in git). Uses the installed Chrome to encode.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { inflateSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { reliefBox, unitProjection } from '../src/map/relief.ts';

const TILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/';
const CACHE = 'pipeline/cache/';
const DATA = 'public/data/countries';
const OUT = 'public/img/relief';
/** Image pixels along a country's longer side. */
const PX = 900;
const USER_AGENT =
  'TrainleDataBuild/1.0 (https://joewdavies.github.io/trainle/)';

/** An 8-bit RGB PNG (all that a Terrarium tile is) to its elevations in m. */
function elevations(png: Buffer): Float32Array {
  const data: Buffer[] = [];
  let width = 0;
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) {
    const type = png.toString('ascii', at + 4, at + 8);
    const body = png.subarray(at + 8, at + 8 + png.readUInt32BE(at));
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      if (width !== 256 || body[8] !== 8 || body[9] !== 2 || body[12] !== 0)
        throw new Error('not a Terrarium tile');
    }
    if (type === 'IDAT') data.push(body);
  }
  const raw = inflateSync(Buffer.concat(data));
  const stride = width * 3;
  const px = Buffer.alloc(stride * width);
  for (let y = 0; y < width; y++) {
    const filter = raw[y * (stride + 1)]!;
    for (let x = 0; x < stride; x++) {
      const a = x >= 3 ? px[y * stride + x - 3]! : 0;
      const b = y ? px[(y - 1) * stride + x]! : 0;
      const c = x >= 3 && y ? px[(y - 1) * stride + x - 3]! : 0;
      const p = a + b - c;
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      const add = [0, a, b, (a + b) >> 1, paeth][filter]!;
      px[y * stride + x] = (raw[y * (stride + 1) + 1 + x]! + add) & 255;
    }
  }
  const out = new Float32Array(width * width);
  for (let i = 0; i < out.length; i++)
    out[i] = px[i * 3]! * 256 + px[i * 3 + 1]! + px[i * 3 + 2]! / 256 - 32768;
  return out;
}

/** The pixel grid of one country's image and where each pixel is on Earth. */
function plan(file: string) {
  const data = JSON.parse(readFileSync(`${DATA}/${file}`, 'utf-8'));
  const box = reliefBox(data);
  const unit = Math.max(box.width, box.height) / PX;
  const km = unit * 6371;
  const width = Math.ceil(box.width / unit);
  const height = Math.ceil(box.height / unit);
  const invert = unitProjection(data).invert!;
  const lat = invert([box.x + box.width / 2, box.y + box.height / 2])![1];
  // The first zoom no more than 1.5 times coarser than the image.
  let z = 0;
  const tileKm = () =>
    (40075 * Math.cos((lat * Math.PI) / 180)) / (256 * 2 ** z);
  while (tileKm() > km * 1.5 && z < 10) z++;
  /** Position of an image pixel in zoom-z tile pixels. */
  const at = (i: number, j: number): [number, number] => {
    const [lon, la] = invert([
      box.x + ((i + 0.5) * box.width) / width,
      box.y + ((j + 0.5) * box.height) / height,
    ])!;
    const r = (Math.max(-85, Math.min(85, la)) * Math.PI) / 180;
    const n = 256 * 2 ** z;
    return [
      ((lon + 180) / 360) * n,
      ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * n,
    ];
  };
  return { id: file.replace('.json', ''), width, height, km, z, at };
}
type Plan = ReturnType<typeof plan>;

function tilesOf({ width, height, z, at }: Plan): string[] {
  const all = new Set<string>();
  const n = 2 ** z;
  for (let j = 0; j <= height + 15; j += 16)
    for (let i = 0; i <= width + 15; i += 16) {
      const [x, y] = at(Math.min(i, width), Math.min(j, height));
      all.add(`${z}/${((Math.floor(x / 256) % n) + n) % n}/${Math.floor(y / 256)}`); // prettier-ignore
    }
  return [...all];
}

const tileFile = (t: string) => `${CACHE}terrain/${t.replaceAll('/', '-')}.png`;

async function fetchTiles(tiles: string[]) {
  const missing = tiles.filter((t) => !existsSync(tileFile(t)));
  if (!missing.length) return;
  mkdirSync(`${CACHE}terrain`, { recursive: true });
  let next = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (next < missing.length) {
        const t = missing[next++]!;
        const res = await fetch(`${TILES}${t}.png`, {
          headers: { 'User-Agent': USER_AGENT },
        });
        if (!res.ok) throw new Error(`tile ${t}: HTTP ${res.status}`);
        writeFileSync(tileFile(t), Buffer.from(await res.arrayBuffer()));
      }
    }),
  );
}

/** Grey shadows on white, to be multiplied over the map. */
function shade(p: Plan): Uint8Array {
  const cache = new Map<string, Float32Array>();
  const n = 2 ** p.z;
  const value = (x: number, y: number) => {
    const t = `${p.z}/${(((x >> 8) % n) + n) % n}/${y >> 8}`;
    let tile = cache.get(t);
    if (!tile) {
      // A pixel just past the last sampled tile: flat.
      if (!existsSync(tileFile(t))) return 0;
      cache.set(t, (tile = elevations(readFileSync(tileFile(t)))));
    }
    // The sea floor is not drawn.
    return Math.max(0, tile[(y & 255) * 256 + (x & 255)]!);
  };
  const { width, height, km } = p;
  const elev = new Float32Array(width * height);
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const [x, y] = p.at(i, j);
      const [x0, y0] = [Math.floor(x - 0.5), Math.floor(y - 0.5)];
      const [fx, fy] = [x - 0.5 - x0, y - 0.5 - y0];
      elev[j * width + i] =
        (value(x0, y0) * (1 - fx) + value(x0 + 1, y0) * fx) * (1 - fy) +
        (value(x0, y0 + 1) * (1 - fx) + value(x0 + 1, y0 + 1) * fx) * fy;
    }
  const out = new Uint8Array(width * height);
  // Heights are exaggerated more the coarser the image, as slopes average out.
  const scale = (3 + km * 4) / (8 * km * 1000);
  const e = (i: number, j: number) =>
    elev[
      Math.min(height - 1, Math.max(0, j)) * width +
        Math.min(width - 1, Math.max(0, i))
    ]!;
  // Light from the north-west, 45 degrees up.
  const [lx, ly, lz] = [-0.5, -0.5, Math.SQRT1_2];
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const dx =
        (e(i + 1, j - 1) + 2 * e(i + 1, j) + e(i + 1, j + 1) -
          e(i - 1, j - 1) - 2 * e(i - 1, j) - e(i - 1, j + 1)) * scale; // prettier-ignore
      const dy =
        (e(i - 1, j + 1) + 2 * e(i, j + 1) + e(i + 1, j + 1) -
          e(i - 1, j - 1) - 2 * e(i, j - 1) - e(i + 1, j - 1)) * scale; // prettier-ignore
      const light = (-dx * lx - dy * ly + lz) / Math.hypot(dx, dy, 1);
      const dark = Math.max(0, Math.min(1, (lz - light) / lz));
      out[j * width + i] = Math.round(255 - dark * 170);
    }
  return out;
}

async function main() {
  const plans = readdirSync(DATA).map(plan);
  const tiles = [...new Set(plans.flatMap(tilesOf))];
  const missing = tiles.filter((t) => !existsSync(tileFile(t))).length;
  console.log(`${plans.length} countries, ${tiles.length} tiles, ${missing} to fetch`); // prettier-ignore
  if (process.argv.includes('--count')) return;
  await fetchTiles(tiles);

  const browser = await chromium.launch({
    channel: process.env.PW_CHANNEL ?? 'chrome',
  });
  const page = await browser.newPage();
  mkdirSync(OUT, { recursive: true });
  let bytes = 0;
  for (const p of plans) {
    const url = await page.evaluate(
      async ({ b64, width, height }) => {
        const grey = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const rgba = new Uint8ClampedArray(width * height * 4);
        for (let i = 0; i < grey.length; i++)
          rgba.set([grey[i]!, grey[i]!, grey[i]!, 255], i * 4);
        const canvas = new OffscreenCanvas(width, height);
        canvas.getContext('2d')!.putImageData(new ImageData(rgba, width, height), 0, 0); // prettier-ignore
        const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.7 }); // prettier-ignore
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let s = '';
        for (const x of bytes) s += String.fromCharCode(x);
        return btoa(s);
      },
      {
        b64: Buffer.from(shade(p)).toString('base64'),
        width: p.width,
        height: p.height,
      },
    );
    const file = Buffer.from(url, 'base64');
    bytes += file.length;
    writeFileSync(`${OUT}/${p.id}.webp`, file);
  }
  await browser.close();
  console.log(`${plans.length} images, ${Math.round(bytes / 1024 / plans.length)} KB each on average`); // prettier-ignore
}

await main();
