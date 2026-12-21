// Descarga de WordPress las imágenes de textos.txt y las deja en imagenes/<id>.jpg
// listas para Instagram (JPG, 1080 px de ancho, proporción entre 4:5 y 1.91:1).
// Uso: npm run preparar   (solo hace falta al añadir fotos nuevas a textos.txt)
import fs from 'node:fs';
import sharp from 'sharp';
import { config, leerTextos } from './comun.mjs';

fs.mkdirSync('imagenes', { recursive: true });

for (const { id } of leerTextos()) {
  const destino = `imagenes/${id}.jpg`;
  if (fs.existsSync(destino)) continue;
  const media = await (await fetch(`${config.web}/wp-json/wp/v2/media/${id}?_fields=source_url`)).json();
  if (!media.source_url) { console.error(`✗ ${id}: no existe en WordPress`); continue; }
  const buf = Buffer.from(await (await fetch(media.source_url)).arrayBuffer());

  const { width: w, height: h } = await sharp(buf).metadata();
  const r = Math.min(Math.max(w / h, 0.81), 1.9); // recorta solo si se sale de lo que admite Instagram
  const ancho = Math.min(w, Math.round(h * r)), alto = Math.min(h, Math.round(w / r));
  await sharp(buf)
    .extract({ left: Math.floor((w - ancho) / 2), top: Math.floor((h - alto) / 2), width: ancho, height: alto })
    .resize({ width: 1080, withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(destino);
  console.log(`✓ ${destino}`);
}
