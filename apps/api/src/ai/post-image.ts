import { PALETTES, formatTaka, type Language, type PaletteId, type PostImageInput } from '@sellora/shared';
import { join } from 'node:path';
import sharp, { type OverlayOptions } from 'sharp';

const FONTS = join(__dirname, '..', '..', 'assets', 'fonts');
/** 4:5, the tallest shape Facebook shows without cropping on a phone. */
const W = 1080;
const H = 1350;
const PAD = 72;

export type PostImage = {
  design: PostImageInput['design'];
  headline: string;
  points: string[];
  photo: Buffer | null;
  shopName: string;
  palette: PaletteId;
  language: Language;
  price: number;
  comparePrice: number | null;
};

type Words = { size: number; color: string; width: number; bold?: boolean; strike?: boolean; maxHeight?: number };

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
let fontsReady: Promise<unknown> | undefined;

/**
 * Draws a text with Pango, the one renderer here that joins Bangla letters correctly.
 * (Satori and resvg, the usual choices, both break words like মুক্তিযোদ্ধা.)
 */
async function draw(text: string, { size, color, width, bold = true, strike, maxHeight = Infinity }: Words) {
  const file = (name: string) => join(FONTS, `${name}-${bold ? 'Bold' : 'Medium'}.ttf`);
  const once = (points: number, fontfile: string, sample = text) =>
    sharp({
      text: {
        text: `<span foreground="${color}"${strike ? ' strikethrough="true"' : ''}>${escape(sample)}</span>`,
        font: `Noto Sans, Noto Sans Bengali ${bold ? 'Bold' : 'Medium'} ${points}`,
        fontfile,
        width,
        rgba: true,
        dpi: 72,
        spacing: Math.round(points * 0.12),
      },
    })
      .png()
      .toBuffer({ resolveWithObject: true });
  // Each call can load one font file, and loaded files stay known.
  fontsReady ??= Promise.all(['NotoSansBengali-Bold', 'NotoSansBengali-Medium', 'NotoSans-Medium'].map((n) => once(10, join(FONTS, `${n}.ttf`), 'ক')));
  await fontsReady;
  for (let points = size; ; points = Math.round(points * 0.88)) {
    const made = await once(points, file('NotoSans'));
    if (made.info.height <= maxHeight || points < 22) return { input: made.data, width: made.info.width, height: made.info.height };
  }
}

const block = (width: number, height: number, inner: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${inner}</svg>`);

/** Draws one post picture as a JPEG. */
export async function drawPostImage(p: PostImage): Promise<Buffer> {
  const { accent, dark, tint } = PALETTES[p.palette];
  const wide = W - PAD * 2;
  const layers: OverlayOptions[] = [];
  const photo = (width: number, height: number) =>
    p.photo
      ? sharp(p.photo).resize(width, height, { fit: 'cover', position: 'attention' }).toBuffer()
      : sharp({ create: { width, height, channels: 3, background: tint } }).png().toBuffer();
  let background = '#ffffff';

  if (p.design === 'photo') {
    layers.push({ input: await photo(W, H), left: 0, top: 0 });
    const headline = await draw(p.headline, { size: 84, color: '#ffffff', width: wide, maxHeight: 330 });
    const shop = await draw(p.shopName, { size: 34, color: '#ffffff', width: wide, bold: false, maxHeight: 60 });
    const top = H - PAD - shop.height - 32 - headline.height;
    const shade = H - top + 260;
    layers.push({ input: block(W, shade, `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="0.45" stop-color="#000" stop-opacity="0.62"/><stop offset="1" stop-color="#000" stop-opacity="0.82"/></linearGradient></defs><rect width="${W}" height="${shade}" fill="url(#g)"/>`), left: 0, top: H - shade });
    layers.push({ input: headline.input, left: PAD, top }, { input: shop.input, left: PAD, top: H - PAD - shop.height });
  }

  if (p.design === 'offer') {
    background = accent;
    const photoHeight = 890;
    layers.push({ input: await photo(W, photoHeight), left: 0, top: 0 });
    const headline = await draw(p.headline, { size: 56, color: '#ffffff', width: wide, maxHeight: 160 });
    const price = await draw(formatTaka(p.price, p.language), { size: 118, color: '#ffffff', width: wide, maxHeight: 170 });
    const left = (y: number, made: { input: Buffer }) => layers.push({ input: made.input, left: PAD, top: Math.round(y) });
    let y = photoHeight + 52;
    left(y, headline);
    y += headline.height + 30;
    left(y, price);
    if (p.comparePrice) {
      const old = await draw(formatTaka(p.comparePrice, p.language), { size: 50, color: '#ffffffb0', width: 400, bold: false, strike: true, maxHeight: 80 });
      layers.push({ input: old.input, left: PAD + price.width + 36, top: Math.round(y + price.height - old.height - 6) });
    }
    const shop = await draw(`${p.shopName}  ·  ${p.language === 'bn' ? 'ক্যাশ অন ডেলিভারি' : 'Cash on delivery'}`, { size: 34, color: '#ffffff', width: wide, bold: false, maxHeight: 60 });
    left(H - 56 - shop.height, shop);
  }

  if (p.design === 'points') {
    background = tint;
    const headline = await draw(p.headline, { size: 72, color: dark, width: wide, maxHeight: 190 });
    layers.push({ input: headline.input, left: PAD, top: PAD });
    const lines = await Promise.all(p.points.filter(Boolean).slice(0, 4).map((t) => draw(t, { size: 42, color: '#14213d', width: wide - 64, bold: false, maxHeight: 110 })));
    let y = PAD + headline.height + 46;
    for (const made of lines) {
      // Pango crops to the ink, so lines are centred in rows of equal height.
      const row = Math.max(made.height, 52);
      layers.push({ input: block(28, 28, `<circle cx="14" cy="14" r="14" fill="${accent}"/>`), left: PAD, top: Math.round(y + 12) });
      layers.push({ input: made.input, left: PAD + 64, top: Math.round(y + (row - made.height) / 2) });
      y += row + 24;
    }
    const shop = await draw(p.shopName, { size: 34, color: dark, width: wide, bold: false, maxHeight: 60 });
    const top = Math.round(y + 26);
    const height = H - top - shop.height - 84;
    const mask = block(wide, height, `<rect width="${wide}" height="${height}" rx="36" fill="#fff"/>`);
    layers.push({ input: await sharp(await photo(wide, height)).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer(), left: PAD, top });
    layers.push({ input: shop.input, left: PAD, top: H - 44 - shop.height });
  }

  return sharp({ create: { width: W, height: H, channels: 3, background } }).composite(layers).jpeg({ quality: 88, mozjpeg: true }).toBuffer();
}
