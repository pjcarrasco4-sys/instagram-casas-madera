// Publica en Instagram y en la página de Facebook la siguiente foto de la cola si ya han pasado los días configurados.
// Uso: npm run publicar        (necesita META_TOKEN: token de la página de Facebook)
//      npm run simular         (muestra lo que publicaría, sin tocar nada)
import fs from 'node:fs';
import { config, leerTextos } from './comun.mjs';

const SIMULAR = process.argv.includes('--simular');
const API = 'https://graph.facebook.com/v27.0';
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

const token = process.env.META_TOKEN;
if (!token) throw new Error('Falta el secreto META_TOKEN');

async function api(ruta, params = {}, metodo = 'GET') {
  const url = new URL(`${API}/${ruta}`);
  const cuerpo = new URLSearchParams({ ...params, access_token: token });
  if (metodo === 'GET') url.search = cuerpo;
  const res = await fetch(url, metodo === 'POST' ? { method: 'POST', body: cuerpo } : {});
  const json = await res.json();
  if (json.error) throw new Error(`Meta: ${json.error.message}`);
  return json;
}

// El token es el de la página de Facebook: con él se llega también a su Instagram vinculado
const pagina = await api('me', { fields: 'id,name,instagram_business_account{id,username}' });
const ig = pagina.instagram_business_account;
const errores = [];

// 1) Instagram
try {
  if (!ig) throw new Error('la página no tiene Instagram vinculado');
  const { id: contenedor } = await api(`${ig.id}/media`, { image_url: imageUrl, caption }, 'POST');
  for (let i = 0; i < 20; i++) { // Instagram procesa la imagen antes de poder publicarla
    const { status_code } = await api(contenedor, { fields: 'status_code' });
    if (status_code === 'FINISHED') break;
    if (status_code === 'ERROR' || i === 19) throw new Error(`no pudo procesar ${imageUrl} (${status_code})`);
    await new Promise(r => setTimeout(r, 5000));
  }
  const { id } = await api(`${ig.id}/media_publish`, { creation_id: contenedor }, 'POST');
  console.log(`✓ Instagram @${ig.username}: post ${id}`);
} catch (e) { errores.push(`Instagram: ${e.message}`); }

// 2) Página de Facebook
try {
  const { post_id } = await api(`${pagina.id}/photos`, { url: imageUrl, message: caption }, 'POST');
  console.log(`✓ Facebook ${pagina.name}: post ${post_id}`);
} catch (e) { errores.push(`Facebook: ${e.message}`); }

// Si al menos una red lo publicó, la foto cuenta como publicada (para no repetirla)
if (errores.length < 2) {
  estado.publicados.push(post.id);
  estado.ultima = new Date().toISOString();
  fs.writeFileSync(ESTADO, JSON.stringify(estado, null, 2) + '\n');
}
if (errores.length) throw new Error(errores.join(' | '));
