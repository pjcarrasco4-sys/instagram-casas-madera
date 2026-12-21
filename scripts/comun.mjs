import fs from 'node:fs';

export const config = JSON.parse(fs.readFileSync('config.json', 'utf8'));

// Lee textos.txt -> [{ id, texto }] en orden de publicación
export function leerTextos() {
  const lineas = fs.readFileSync('textos.txt', 'utf8').replace(/\r/g, '').split('\n');
  const posts = [];
  for (const l of lineas) {
    const m = l.match(/^===\s*(\d+)/);
    if (m) posts.push({ id: m[1], texto: '' });
    else if (posts.length && !l.startsWith('#')) posts.at(-1).texto += l + '\n';
  }
  return posts.map(p => ({ ...p, texto: p.texto.trim() }));
}
