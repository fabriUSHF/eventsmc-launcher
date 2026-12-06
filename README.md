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

## Postulaciones

El formulario está alojado en Google Apps Script, separado de la web pública:

- Portal para postulantes: <https://script.google.com/macros/s/AKfycbxRyoVj0loDAe9I7rXQp2VS21l4pEsx7JRCuUzPBzNhUUit2BZZhw5LZ00UTiToe69FZQ/exec>
- Configuración del webhook (solo la cuenta Google propietaria): <https://script.google.com/macros/s/AKfycbz14aFwAA9AQsF1tweZ5LNhm7ctvWeMHFI2tizUnCEkIli_Qt6fZlE5mdssi9J3yAjAzw/exec?mode=admin>

El acceso público requiere una sesión de Google. El servidor valida las respuestas, limita los envíos y transmite los datos directamente a Discord; no conserva una copia de las postulaciones. El webhook se guarda en las propiedades privadas del proyecto y no se devuelve a la página. El canal de Discord debe tener permisos restringidos al equipo que revisa las postulaciones.

En el panel puedes activar/desactivar los envíos y guardar o reemplazar el webhook. Para activar, primero configura un webhook nuevo en el canal privado. No reutilices el webhook que se compartió anteriormente ni lo incluyas en el código o en GitHub. Eliminar el webhook también desactiva los envíos.

El formulario pide una declaración de permiso a quienes tienen menos de 18 años; no verifica por sí mismo la identidad ni el consentimiento del tutor. Revisa el aviso de privacidad y los términos antes de aceptar candidaturas. Los textos no constituyen una certificación de cumplimiento legal.

Google puede mostrar “app no verificada” porque Apps Script solicita permisos para procesar envíos y consultar la identidad de la cuenta administradora. Esa advertencia no se elimina cambiando el HTML: para obtener la verificación oficial, la persona propietaria debe completar la pantalla de consentimiento y la revisión OAuth del proyecto de Google Cloud vinculado, incluida la verificación de dominio que Google requiera. No se debe pedir a postulantes que omitan las advertencias de seguridad.

La página principal se compila con `npm run build:pages` y el workflow de GitHub Pages la publica desde `main`. El portal de Apps Script tiene su propio despliegue y se actualiza de forma independiente.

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
