// Publica en Instagram la siguiente foto de la cola si ya han pasado los días configurados.
// Uso: npm run publicar        (necesita IG_TOKEN)
//      npm run simular         (muestra lo que publicaría, sin tocar nada)
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { config, leerTextos } from './comun.mjs';

const SIMULAR = process.argv.includes('--simular');
const API = 'https://graph.instagram.com';
const ESTADO = 'estado.json';
const estado = fs.existsSync(ESTADO) ? JSON.parse(fs.readFileSync(ESTADO, 'utf8')) : { publicados: [], ultima: null };

// ¿Toca publicar hoy? (2 h de margen por si GitHub arranca tarde)
const horas = estado.ultima ? (Date.now() - Date.parse(estado.ultima)) / 36e5 : Infinity;
if (!SIMULAR && horas < config.diasEntrePublicaciones * 24 - 2) {
  console.log(`Aún no toca: última publicación hace ${Math.round(horas)} h.`);
  process.exit(0);
}

const post = leerTextos().find(p => !estado.publicados.includes(p.id));
if (!post) { console.log('⚠ No quedan publicaciones en la cola: añade más a textos.txt.'); process.exit(0); }

const caption = `${post.texto}\n\n${config.llamadaAccion}\n\n${config.hashtags}`;
const base = process.env.IMG_BASE
  ?? `https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY}/${process.env.GITHUB_REF_NAME ?? 'main'}/imagenes`;
const imageUrl = `${base}/${post.id}.jpg`;

if (caption.length > 2200 || (caption.match(/#/g) ?? []).length > 30) throw new Error(`Texto de ${post.id} demasiado largo o con más de 30 hashtags`);
if (!fs.existsSync(`imagenes/${post.id}.jpg`)) throw new Error(`Falta imagenes/${post.id}.jpg: ejecuta npm run preparar`);

if (SIMULAR) {
  console.log(`--- SIMULACIÓN ---\nImagen: ${imageUrl}\n\n${caption}\n\n(${caption.length} caracteres)`);
  process.exit(0);
}

const token = process.env.IG_TOKEN;
if (!token) throw new Error('Falta el secreto IG_TOKEN');

async function api(ruta, params = {}, metodo = 'GET') {
  const url = new URL(`${API}/${ruta}`);
  const cuerpo = new URLSearchParams({ ...params, access_token: token });
  if (metodo === 'GET') url.search = cuerpo;
  const res = await fetch(url, metodo === 'POST' ? { method: 'POST', body: cuerpo } : {});
  const json = await res.json();
  if (json.error) throw new Error(`Instagram: ${json.error.message}`);
  return json;
}

const { user_id, username } = await api('me', { fields: 'user_id,username' });
const { id: contenedor } = await api(`${user_id}/media`, { image_url: imageUrl, caption }, 'POST');

// Instagram procesa la imagen antes de poder publicarla
for (let i = 0; i < 20; i++) {
  const { status_code } = await api(contenedor, { fields: 'status_code' });
  if (status_code === 'FINISHED') break;
  if (status_code === 'ERROR' || i === 19) throw new Error(`Instagram no pudo procesar la imagen ${imageUrl} (${status_code})`);
  await new Promise(r => setTimeout(r, 5000));
}
const { id: publicado } = await api(`${user_id}/media_publish`, { creation_id: contenedor }, 'POST');

estado.publicados.push(post.id);
estado.ultima = new Date().toISOString();
fs.writeFileSync(ESTADO, JSON.stringify(estado, null, 2) + '\n');
console.log(`✓ Publicada la imagen ${post.id} en @${username} (post ${publicado}).`);

// El token caduca a los 60 días: lo renovamos y guardamos el nuevo en GitHub (si hay GH_TOKEN)
try {
  const { access_token } = await api('refresh_access_token', { grant_type: 'ig_refresh_token' });
  if (process.env.GH_TOKEN && access_token) {
    execFileSync('gh', ['secret', 'set', 'IG_TOKEN', '--repo', process.env.GITHUB_REPOSITORY], { input: access_token });
    console.log('✓ Token renovado otros 60 días.');
  }
} catch (e) {
  console.log(`⚠ No se pudo renovar el token: ${e.message}`);
}
