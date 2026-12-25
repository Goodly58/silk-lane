// Makes the PNG app icons from the logo. Run with: node tools/icons.mjs
import sharp from 'sharp';
const logo = (rx, pad = 0) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${36 + 2 * pad} ${36 + 2 * pad}" width="512" height="512"><rect x="${-pad}" y="${-pad}" width="${36 + 2 * pad}" height="${36 + 2 * pad}" rx="${rx}" fill="#2b4a55"/><path d="M12 27c0-6 12-6 12-12 0-3-2-5.5-5-5.5" fill="none" stroke="#f2f7f9" stroke-width="3.6" stroke-linecap="round"/></svg>`);
await sharp(logo(12)).resize(192).png().toFile('public/icon-192.png');
await sharp(logo(12)).resize(512).png().toFile('public/icon-512.png');
await sharp(logo(0, 5)).resize(512).png().toFile('public/icon-512-full.png');
await sharp(logo(0, 3)).resize(180).png().toFile('public/apple-touch-icon.png');
