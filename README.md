# EventsMC Studios

Sitio público: <https://fabriushf.github.io/eventsmc-launcher/>

Los eventos públicos se guardan en `public/data/events.json`. El sitio principal consulta el archivo cada 30 segundos. La administración puede hacerse desde un panel visual privado en Netlify o, como alternativa, desde GitHub Actions.

## Panel visual privado en Netlify

Netlify aloja el panel `/admin` y sus funciones seguras. El formulario envía solo los datos del evento y el enlace HTTPS de la imagen; no carga archivos. Una función del servidor valida los datos y actualiza `public/data/events.json` con una GitHub App. Ese commit activa la publicación habitual de GitHub Pages.

### 1. Crear el sitio en Netlify

1. En Netlify, crea un sitio nuevo importando el repositorio `fabriUSHF/eventsmc-launcher` desde GitHub.
2. Usa la rama `main`. El archivo `netlify.toml` configura las pruebas, la compilación, la carpeta `dist/public` y las funciones de Netlify.
3. Espera al primer despliegue y copia la URL HTTPS asignada al sitio, por ejemplo `https://nombre-del-sitio.netlify.app`.

El sitio de GitHub Pages compila solo la web pública; `admin.html` se sirve desde Netlify, no desde la página pública de GitHub.

### 2. Crear una GitHub App para el panel

En GitHub, abre **Settings → Developer settings → GitHub Apps → New GitHub App**:

1. Ponle un nombre y usa la URL de Netlify como **Homepage URL**.
2. En **User authorization callback URL**, pon `https://TU-SITIO.netlify.app/.netlify/functions/auth-callback`, reemplazando el dominio por el tuyo.
3. Desactiva los webhooks si no los vas a usar.
4. En **Repository permissions**, asigna **Contents: Read and write** y deja **Metadata: Read-only**.
5. Instala la app solamente en `fabriUSHF/eventsmc-launcher`.
6. Guarda el **App ID**, el **Client ID**, crea un **Client secret** y genera una **private key**. Después de instalarla, copia también el ID numérico de la instalación, visible en la URL de configuración de la GitHub App.

La función usa el Client ID/secret solo para comprobar la identidad de GitHub. La private key genera un token temporal de la App limitado al repositorio; nunca se envía al navegador.

### 3. Añadir variables en Netlify

Abre el sitio en Netlify y ve a **Site configuration → Environment variables**. Añade estas variables para el contexto **Production**:

| Variable | Valor |
| --- | --- |
| `SITE_URL` | URL HTTPS exacta del sitio Netlify, sin `/` al final |
| `ADMIN_GITHUB_USERS` | Usuarios GitHub permitidos, separados por comas; por ejemplo `fabriUSHF,otro-admin` |
| `SESSION_SECRET` | Secreto aleatorio de al menos 32 bytes; genéralo con el comando de abajo |
| `GITHUB_APP_CLIENT_ID` | Client ID de la GitHub App |
| `GITHUB_APP_CLIENT_SECRET` | Client secret de la GitHub App |
| `GITHUB_APP_ID` | App ID de la GitHub App |
| `GITHUB_APP_PRIVATE_KEY` | Contenido completo del archivo `.pem` descargado |
| `GITHUB_APP_INSTALLATION_ID` | ID numérico de la instalación de la App en el repositorio |
| `GITHUB_OWNER` | `fabriUSHF` |
| `GITHUB_REPO` | `eventsmc-launcher` |
| `GITHUB_BRANCH` | `main` |

Para generar `SESSION_SECRET` en PowerShell, ejecuta:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Copia ese resultado directamente a la variable de Netlify. No lo publiques ni lo agregues al repositorio. Pega la private key completa; si Netlify no conserva los saltos de línea, reemplaza cada salto por `\n`.

### 4. Desplegar y usar el panel

Después de guardar las variables, vuelve a desplegar el sitio en Netlify. Abre `https://TU-SITIO.netlify.app/admin`, inicia sesión con una cuenta cuyo nombre de usuario esté en `ADMIN_GITHUB_USERS` y publica desde el formulario. Desde allí también puedes editar o eliminar; los cambios se guardan en GitHub y se publican automáticamente.

Si una persona deja de ser admin, quítala de `ADMIN_GITHUB_USERS` y vuelve a desplegar. Los eventos, incluidos sus códigos e imágenes, son públicos; no guardes datos privados en ellos. No copies credenciales o tokens en el código del navegador.

## Alternativa: GitHub Actions

Si Netlify todavía no está configurado, la forma existente sigue disponible:

1. Inicia sesión en GitHub con una cuenta con permiso de escritura en el repositorio.
2. Abre <https://github.com/fabriUSHF/eventsmc-launcher/actions/workflows/pages.yml> y pulsa **Run workflow** en `main`.
3. Elige `create`, `update` o `delete`. Al crear, el ID se genera automáticamente; para editar o eliminar, escribe el ID exacto de `public/data/events.json`.
4. Completa título, descripción, fecha, categoría, enlace HTTPS público de la imagen y, si aplica, el código del launcher. Pulsa **Run workflow** y espera a que termine correctamente.

Para una imagen del propio repositorio, súbela a `public/images/events/` y usa su URL pública (por ejemplo, `https://fabriushf.github.io/eventsmc-launcher/images/events/mi-imagen.png`).

## Desarrollo local

Requiere Node.js 22 o superior:

```powershell
npm.cmd ci
npm.cmd run dev
npm.cmd test
npm.cmd run build
npm.cmd run build:pages
```

`npm run build` genera la web pública y el panel para Netlify. `npm run build:pages` genera solo la web pública para GitHub Pages.

## Launcher

El instalador conserva el enlace Dropbox del material recibido. No se proporcionó firma digital ni hash para verificarlo; no descargamos ni comprobamos el binario. El sitio no recomienda ignorar SmartScreen ni desactivar protecciones de Windows.
