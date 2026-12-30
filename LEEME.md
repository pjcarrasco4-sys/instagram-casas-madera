# Publicación automática en Instagram y Facebook — Casas de Madera Madrid

Cada día GitHub revisa si han pasado 3 días desde la última publicación. Si es así, publica la siguiente foto de `textos.txt` con su texto, la llamada a la acción y los hashtags de `config.json`. **No gasta tokens de IA**: los textos ya están escritos.

| Archivo | Para qué sirve |
|---|---|
| `textos.txt` | Cola de publicaciones (orden = orden de publicación). Se puede editar a mano. |
| `config.json` | Días entre posts, llamada a la acción y hashtags. |
| `imagenes/` | Fotos de la web ya convertidas a JPG para Instagram. |
| `estado.json` | Lo crea el sistema: qué se ha publicado y cuándo. |

## Cómo está conectado
- App de Meta **Casas de Madera Madrid** (ID 29199028243132423), en modo desarrollo.
- Página de Facebook **Casas de Madera Madrid** (912485905289590) vinculada a **@casasdemaderamadrid** (17841480386663571).
- Secreto de GitHub `META_TOKEN`: token del usuario del sistema **publicador** del portfolio (no caduca ni depende de la contraseña de nadie). Con él el script obtiene el de la página y publica en ella y en su Instagram.
- El repositorio es **público** porque Meta descarga las fotos desde su URL pública. Solo contiene fotos y textos que ya están en la web.

## Si algún día hay que renovar el token
1. [Usuarios del sistema](https://business.facebook.com/latest/settings/system_users?business_id=942458668133807) del portfolio → **publicador** → **Generar token**.
2. App *Casas de Madera Madrid* → caducidad **Nunca** → permisos: pages_manage_posts, pages_show_list, pages_read_engagement, instagram_basic, instagram_content_publish, business_management → **Generar token** → copiarlo (solo se muestra una vez).
3. GitHub → Settings → Secrets and variables → Actions → `META_TOKEN` → actualizar.

## Si una red falla
Cada red se controla por separado. Se intenta 3 veces y, si sigue fallando, la foto queda en `pendientes` dentro de `estado.json` y se reintenta en la ejecución del día siguiente. El motivo del error aparece en rojo en el resumen de la ejecución (pestaña **Actions**).

## Probar
**Actions → Publicar en Instagram y Facebook → Run workflow**: con "Solo simular" marcado muestra el texto sin publicar; desmarcado publica la siguiente foto.

## Añadir casas nuevas
1. Sube la foto a WordPress y mira su ID (Medios → abrir la imagen → número `post=` de la URL).
2. Añade en `textos.txt` un bloque `=== ID` con su texto.
3. Ejecuta `npm install` y `npm run preparar`, y sube los cambios a GitHub.

La cola actual (41 fotos) dura unos 4 meses. Cuando se acerque el final, pide a Claude: *"escribe 20 textos nuevos para estas fotos siguiendo textos.txt"*.
