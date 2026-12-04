# EventsMC Studios

La carpeta genera dos sitios Firebase Hosting separados:

- **Sitio público:** eventos, launcher y contacto por Discord. No incluye enlace ni panel de administración.
- **Consola privada:** una dirección web independiente para que los administradores inicien sesión y gestionen eventos. No está enlazada desde el sitio público; ocultar la dirección no reemplaza la autenticación.

Ambos usan Firebase Authentication, Firestore, Cloud Storage y Cloud Functions. Las reglas deniegan escrituras desde el navegador y las funciones servidoras solo aceptan solicitudes de cuentas con la custom claim `admin: true`.

## Publicación de la web pública

GitHub Pages publica automáticamente `dist/public` cuando se actualiza la rama `main`. La dirección es `https://fabriushf.github.io/eventsmc-launcher/`. La consola de administración no se publica en GitHub Pages: se despliega en el sitio Firebase independiente de la guía inferior y no funcionará hasta que exista un proyecto Firebase configurado.

## Guía paso a paso (Windows)

### 1. Crear la cuenta y proyecto Firebase

1. Entra a [Firebase Console](https://console.firebase.google.com/) con tu cuenta Google y pulsa **Crear un proyecto**. Anota el **ID del proyecto**.
2. Dentro del proyecto, en **Authentication → Comenzar → Proveedores**, habilita **Correo electrónico/contraseña**.
3. En **Firestore Database**, crea la base de datos. En **Storage**, comienza la configuración del bucket.
4. En **Hosting**, crea dos sitios. Puedes usar nombres como `eventsmc-publico` y `eventsmc-admin`, si están disponibles. Guarda ambos **ID de sitio**. Firebase les dará direcciones `https://<id>.web.app`.
5. Cloud Functions requiere que el proyecto tenga una cuenta de facturación vinculada (plan Blaze); el uso puede generar cargos según consumo. Revisa presupuesto y alertas de Google Cloud antes de continuar.

### 2. Instalar herramientas

Instala **Node.js 22** desde [nodejs.org](https://nodejs.org/) y **Firebase CLI**. Abre PowerShell en esta carpeta y ejecuta:

```powershell
npm.cmd install
npm.cmd --prefix functions install
npm.cmd install -g firebase-tools
firebase.cmd login
firebase.cmd use --add
```

En `firebase use --add`, selecciona el proyecto que acabas de crear. Luego asigna los sitios a los destinos de este proyecto. Sustituye `eventsmc-publico` y `eventsmc-admin` por los ID exactos que anotaste:

```powershell
firebase.cmd target:apply hosting public eventsmc-publico
firebase.cmd target:apply hosting admin eventsmc-admin
```

### 3. Conectar la aplicación web

1. En Firebase Console, pulsa el engranaje junto a **Descripción general del proyecto → Configuración del proyecto → Tus aplicaciones → Añadir aplicación → Web**.
2. Registra la app. En PowerShell crea el archivo local con `Copy-Item .env.example .env.local`. Ábrelo en el Bloc de notas y reemplaza los espacios vacíos por los valores de `firebaseConfig` que te muestra Firebase. No compartas ese archivo ni pegues aquí claves de cuenta de servicio.
3. En **Authentication → Configuración → Dominios autorizados**, agrega el dominio del sitio admin, por ejemplo `eventsmc-admin.web.app` (usa el ID real).

### 4. Crear tu cuenta de administrador

1. En **Authentication → Users → Add user**, crea tu cuenta con correo y contraseña. Copia el **UID** que aparece en la tabla.
2. La cuenta necesita la custom claim de administrador; estar creada en Authentication no basta. Se asigna con una identidad de operador confiable y permisos IAM para administrar Firebase Authentication. No hay un botón público para otorgar este rol.
3. Abre PowerShell y configura credenciales ADC de Google Cloud (instala Google Cloud CLI si hace falta). Reemplaza `ID_REAL_DEL_PROYECTO` y `UID_REAL_DE_TU_USUARIO` por los valores copiados en los pasos anteriores:

```powershell
gcloud.cmd auth application-default login
$env:GCLOUD_PROJECT = "ID_REAL_DEL_PROYECTO"
npm.cmd --prefix scripts install
npm.cmd --prefix scripts run set-admin -- UID_REAL_DE_TU_USUARIO
```

El comando solo modifica la cuenta indicada. No guardes archivos de credenciales en esta carpeta. Después de asignar el rol, cierra sesión y vuelve a entrar en la consola admin.

### 5. Publicar

Desde la carpeta del proyecto:

```powershell
npm.cmd run build
npm.cmd --prefix functions run build
firebase.cmd deploy --only firestore,storage,functions,hosting:public,hosting:admin
```

Firebase mostrará las dos direcciones al terminar. Comparte únicamente la dirección pública. Guarda la dirección admin para el equipo. Si cambias de proyecto o computadora, vuelve a ejecutar `firebase use --add` y los dos comandos `firebase target:apply`.

### Uso y seguridad

- En la consola admin inicia sesión, completa título, descripción, fecha, categoría, imagen promocional y código del launcher opcional; elige **Guardar como borrador** o **Publicar en la web**. Desde la lista puedes editar o eliminar eventos.
- Las funciones comprueban rol, campos, categoría, fecha real y el contenido binario de imágenes JPEG/PNG/WebP (máximo 5 MB), y limitan cambios por usuario. El navegador no tiene permiso para escribir directamente en Firestore.
- Firebase Authentication aplica limitación de intentos en sus endpoints; las funciones además limitan cambios por administrador a 20 por minuto.
- Antes de anunciar la web, confirma que las reglas y funciones se hayan desplegado, que una cuenta sin claim no pueda entrar y que el sitio público no muestra borradores.
- El instalador conserva el enlace Dropbox del HTML adjunto. No se proporcionó firma digital ni hash para verificarlo; no descargamos ni comprobamos el binario. La web no aconseja ignorar SmartScreen ni desactivar protecciones de Windows.
