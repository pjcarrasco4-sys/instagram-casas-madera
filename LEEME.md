# Publicación automática en Instagram — Casas de Madera Madrid

Cada día GitHub revisa si han pasado 3 días desde la última publicación. Si es así, publica la siguiente foto de `textos.txt` con su texto, la llamada a la acción y los hashtags de `config.json`. **No gasta tokens de IA**: los textos ya están escritos.

| Archivo | Para qué sirve |
|---|---|
| `textos.txt` | Cola de publicaciones (orden = orden de publicación). Se puede editar a mano. |
| `config.json` | Días entre posts, llamada a la acción y hashtags. |
| `imagenes/` | Fotos de la web ya convertidas a JPG para Instagram. |
| `estado.json` | Lo crea el sistema: qué se ha publicado y cuándo. |

## Puesta en marcha (una sola vez, unos 20 minutos)

### 1. Token de Instagram
1. Entra en <https://developers.facebook.com/apps> → **Crear app** → caso de uso **"Administrar mensajes y contenido en Instagram"**.
2. En la app: **Instagram → Configuración de la API con inicio de sesión de Instagram**.
3. En "Generar tokens de acceso" → **Añadir cuenta** → inicia sesión con la cuenta de Instagram de empresa y acepta los permisos.
4. Pulsa **Generar token** y copia el token (dura 60 días; el sistema lo renueva solo, ver paso 3).

No hace falta vincular Facebook ni publicar la app: en modo desarrollo funciona con tu propia cuenta.

### 2. Subir el proyecto a GitHub
El repositorio debe ser **público**, porque Instagram descarga las fotos desde una URL pública. Solo contiene las fotos y textos que ya están en tu web; el token va en secreto y nunca se ve.

### 3. Secretos del repositorio
En GitHub: **Settings → Secrets and variables → Actions → New repository secret**:
- `IG_TOKEN`: el token del paso 1.
- `GH_PAT`: un token de GitHub para renovar el de Instagram. Se crea en <https://github.com/settings/personal-access-tokens/new> → acceso solo a este repositorio → permiso **Secrets: Read and write**.

### 4. Probar
**Actions → Publicar en Instagram → Run workflow**:
- con "Solo simular" marcado, muestra el texto sin publicar;
- desmarcado, publica de verdad la primera foto. A partir de ahí sigue solo cada 3 días.

## Añadir casas nuevas
1. Sube la foto a WordPress y mira su ID (Medios → abrir la imagen → número `post=` de la URL).
2. Añade en `textos.txt` un bloque `=== ID` con su texto.
3. Ejecuta `npm install` y `npm run preparar`, y sube los cambios a GitHub.

La cola actual (41 fotos) dura unos 4 meses. Cuando se acerque el final, pide a Claude: *"escribe 20 textos nuevos para estas fotos siguiendo textos.txt"*.
