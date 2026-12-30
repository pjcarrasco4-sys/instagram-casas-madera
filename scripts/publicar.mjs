// Publica en Instagram y en la página de Facebook la siguiente foto de la cola si ya han pasado los días configurados.
// Cada red se controla por separado: si una falla, la foto queda en "pendientes" y se reintenta en la siguiente ejecución.
// Uso: npm run publicar        (necesita META_TOKEN: token del usuario del sistema "publicador")
//      npm run simular         (muestra lo que publicaría, sin tocar nada)
import fs from 'node:fs';
import { config, leerTextos } from './comun.mjs';

const SIMULAR = process.argv.includes('--simular');
const API = process.env.META_API ?? 'https://graph.facebook.com/v27.0';
const PAUSA = Number(process.env.PAUSA_MS ?? 30000); // espera entre reintentos
const ESTADO = 'estado.json';
const REDES = ['instagram', 'facebook'];

const estado = fs.existsSync(ESTADO) ? JSON.parse(fs.readFileSync(ESTADO, 'utf8')) : { publicados: [], ultima: null };
estado.pendientes = { instagram: [], facebook: [], ...estado.pendientes };
const guardar = () => fs.writeFileSync(ESTADO, JSON.stringify(estado, null, 2) + '\n');
const espera = ms => new Promise(r => setTimeout(r, ms));

const base = process.env.IMG_BASE
  ?? `https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY}/${process.env.GITHUB_REF_NAME ?? 'main'}/imagenes`;
const cola = leerTextos().map(p => ({
  ...p,
  caption: `${p.texto}\n\n${config.llamadaAccion}\n\n${config.hashtags}`,
  imageUrl: `${base}/${p.id}.jpg`,
}));

// Se cuentan días de calendario, no horas: GitHub puede arrancar varias horas tarde
const dia = fecha => Math.floor(new Date(fecha).getTime() / 864e5);
const toca = !estado.ultima || dia(Date.now()) - dia(estado.ultima) >= config.diasEntrePublicaciones;
const siguiente = cola.find(p => !estado.publicados.includes(p.id));
const atrasados = REDES.map(red => ({ red, post: cola.find(p => p.id === estado.pendientes[red][0]) })).filter(x => x.post);

if (SIMULAR) {
  for (const { red, post } of atrasados) console.log(`Pendiente en ${red}: ${post.id}`);
  console.log(siguiente
    ? `--- SIMULACIÓN (${toca ? 'toca hoy' : 'aún no toca'}) ---\nImagen: ${siguiente.imageUrl}\n\n${siguiente.caption}\n\n(${siguiente.caption.length} caracteres)`
    : 'No quedan publicaciones en la cola.');
  process.exit(0);
}
if (!siguiente) console.log('::warning::No quedan publicaciones en la cola: añade más a textos.txt.');
if (!atrasados.length && !(toca && siguiente)) {
  console.log(`Nada que publicar hoy (última publicación: ${estado.ultima}).`);
  process.exit(0);
}

let token = process.env.META_TOKEN;
if (!token) throw new Error('Falta el secreto META_TOKEN');

async function api(ruta, params = {}, metodo = 'GET') {
  const url = new URL(`${API}/${ruta}`);
  const cuerpo = new URLSearchParams({ ...params, access_token: token });
  if (metodo === 'GET') url.search = cuerpo;
  const res = await fetch(url, metodo === 'POST' ? { method: 'POST', body: cuerpo } : {});
  const { error, ...json } = await res.json();
  if (error) throw new Error(`${error.message} ${error.error_user_msg ?? ''} (código ${error.code}/${error.error_subcode ?? '-'})`);
  return json;
}

async function conReintentos(nombre, fn, veces = 3) {
  for (let i = 1; ; i++) {
    try { return await fn(); } catch (e) {
      if (i === veces) throw e;
      console.log(`… ${nombre}: intento ${i} fallido: ${e.message}`);
      await espera(PAUSA);
    }
  }
}

// Con el token del usuario del sistema se pide el de la página, que es el que publica en ella y en su Instagram vinculado
const pagina = await conReintentos('Meta', async () => {
  const p = await api(config.pagina, { fields: 'id,name,access_token,instagram_business_account{id,username}' });
  if (!p.access_token) throw new Error('META_TOKEN no da acceso a publicar en la página');
  return p;
}).catch(e => {
  console.log(`::error title=Conexión con Meta::${e.message.replace(/\s+/g, ' ')}`); // visible en el resumen de GitHub
  process.exit(1);
});
token = pagina.access_token;
const ig = pagina.instagram_business_account;

const publicarEn = {
  async instagram({ caption, imageUrl }) {
    const { id: contenedor } = await api(`${ig.id}/media`, { image_url: imageUrl, caption }, 'POST');
    for (let i = 0; ; i++) { // Instagram procesa la imagen antes de poder publicarla
      const { status_code, status } = await api(contenedor, { fields: 'status_code,status' });
      if (status_code === 'FINISHED') break;
      if (status_code === 'ERROR' || i === 20) throw new Error(`no pudo procesar la imagen: ${status ?? status_code}`);
      await espera(PAUSA / 6);
    }
    return (await api(`${ig.id}/media_publish`, { creation_id: contenedor }, 'POST')).id;
  },
  async facebook({ caption, imageUrl }) {
    const r = await api(`${pagina.id}/photos`, { url: imageUrl, message: caption }, 'POST');
    return r.post_id ?? r.id;
  },
};

// A veces Meta devuelve error aunque sí haya publicado: se mira antes de cada intento para no duplicar
async function yaPublicado(red, { texto }) {
  const [ruta, campo] = red === 'instagram' ? [`${ig.id}/media`, 'caption'] : [`${pagina.id}/posts`, 'message'];
  const { data = [] } = await api(ruta, { fields: campo, limit: 15 });
  return data.some(m => m[campo]?.startsWith(texto.split('\n')[0]));
}

async function publicar(red, post) {
  try {
    if (red === 'instagram' && !ig) throw new Error('la página no tiene Instagram vinculado');
    if (!fs.existsSync(`imagenes/${post.id}.jpg`)) throw new Error(`falta imagenes/${post.id}.jpg: ejecuta npm run preparar`);
    await conReintentos(red, async () => {
      if (await yaPublicado(red, post)) return console.log(`✓ ${red}: ${post.id} ya estaba publicada`);
      console.log(`✓ ${red}: publicada ${post.id} (post ${await publicarEn[red](post)})`);
    });
    return true;
  } catch (e) {
    console.log(`::error title=${red} ${post.id}::${e.message.replace(/\s+/g, ' ')}`); // visible en el resumen de GitHub
    process.exitCode = 1;
    return false;
  }
}

// 1) Lo que quedó pendiente en alguna red (una foto por red y ejecución)
for (const { red, post } of atrasados) {
  if (await publicar(red, post)) { estado.pendientes[red].shift(); guardar(); }
}

// 2) La siguiente foto de la cola, si toca
if (toca && siguiente) {
  const fallidas = [];
  for (const red of REDES) if (!await publicar(red, siguiente)) fallidas.push(red);
  if (fallidas.length < REDES.length) { // si fallan todas no se marca: mañana se vuelve a intentar entera
    estado.publicados.push(siguiente.id);
    estado.ultima = new Date().toISOString();
    for (const red of fallidas) estado.pendientes[red].push(siguiente.id);
    guardar();
  }
}
