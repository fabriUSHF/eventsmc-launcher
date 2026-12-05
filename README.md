# EventsMC Studios

Web pública: <https://fabriushf.github.io/eventsmc-launcher/>

## Administrar eventos desde GitHub

El panel visual está en <https://fabriushf.github.io/eventsmc-launcher/admin.html>. No necesita servicios externos, claves privadas, tokens ni variables de entorno.

1. Inicia sesión en GitHub con una cuenta que tenga permiso de escritura o administración en `fabriUSHF/eventsmc-launcher`.
2. Abre el panel, crea un evento o elige uno publicado para editarlo o eliminarlo.
3. Pulsa **Continuar a GitHub** y confirma la solicitud con **Submit new issue**.
4. GitHub Actions comprueba los permisos de la cuenta, valida los datos, actualiza `public/data/events.json` y publica la web. Al terminar, comenta el resultado y cierra la solicitud.

El panel no modifica el sitio por sí solo: GitHub confirma la identidad y Actions verifica que la cuenta tenga permiso `write`, `maintain` o `admin` antes de permitir cambios. Las solicitudes se crean como issues en un repositorio público, por lo que su contenido es público; no incluyas información privada. Los datos del evento y el código del launcher también son públicos.

La publicación automática se ejecuta en `.github/workflows/pages.yml`. GitHub Pages debe seguir configurado para publicar con **GitHub Actions**. Los cambios normales en `main` también despliegan el sitio.

## Desarrollo local

Requiere Node.js 22 o superior:

```powershell
npm.cmd ci
npm.cmd run dev
npm.cmd test
npm.cmd run build
npm.cmd run build:pages
```

`npm run build:pages` compila la página pública y el panel visual para GitHub Pages.

## Launcher

El instalador conserva el enlace Dropbox del material recibido. No se proporcionó firma digital ni hash para verificarlo; el binario no está verificado. El sitio no recomienda ignorar SmartScreen ni desactivar protecciones de Windows.
