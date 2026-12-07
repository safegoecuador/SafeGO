# Cuentas Firebase de SafeGo

La app usa Firebase Authentication para iniciar sesión y Cloud Functions/Firestore para perfiles e invitaciones. La app web ya contiene la configuración de Firebase y esta carpeta apunta al mismo proyecto para los despliegues. Las cuentas funcionarán cuando completes la configuración en Firebase Console y despliegues las reglas y funciones.

## Preparar el proyecto

1. Verifica que tienes acceso al proyecto indicado en `../app/assets/www/firebase-config.js`. `.firebaserc` lo selecciona para los comandos de despliegue. Si vas a usar otro proyecto, actualiza ambos archivos con su configuración.
2. Activa **Authentication > Email/Password** y configura **Password policy** para exigir 12 caracteres, mayúsculas, minúsculas, números y caracteres no alfanuméricos. Crea la base de datos de **Cloud Firestore**. Elige la ubicación al crearla; no se puede cambiar después. Las Cloud Functions aplican la misma política al registrar cuentas.
3. En **Authentication > Settings > Authorized domains**, añade `appassets.androidplatform.net` para la WebView Android. Para pruebas locales, añade también `localhost` y `127.0.0.1`.
4. La configuración pública de la aplicación web ya está en `../app/assets/www/firebase-config.js` (`apiKey`, `authDomain`, `projectId` y `appId`). Estos valores identifican el proyecto; no pongas aquí una clave privada ni un archivo de cuenta de servicio.
5. Instala Firebase CLI, entra al proyecto y despliega desde esta carpeta:

```bash
firebase login
npm --prefix functions install
npm --prefix functions test
firebase deploy --only firestore:rules,functions
```

Ejecuta estos comandos desde `android/firebase`. Antes de desplegar, confirma que `firebase projects:list` muestra el proyecto y que es el destino correcto.

Cloud Functions está fijado a `southamerica-east1`. El despliegue de funciones requiere un proyecto Firebase con facturación habilitada. Elige una ubicación de Firestore cercana a esa región y revisa costos/cuotas antes de distribuir la app.

Las funciones aceptan solicitudes únicamente desde `https://appassets.androidplatform.net`, `http://localhost:4173` y `http://127.0.0.1:4173`. Si cambias el origen de desarrollo, ajusta `CALLABLE_OPTIONS.cors` en `functions/index.js`.

## Flujo y datos

- Padre, madre o representante: debe declarar ser mayor de 18, registra nombre, correo personal y fecha de nacimiento de cada hijo menor, y recibe un código por hijo.
- Estudiante: registra el mismo correo que el representante indicó, además de su contraseña y código. El servidor comprueba ambos, consume el código una sola vez y lo hace vencer a los siete días.
- Adulto independiente: debe declarar tener 18 años o más y registra su propia cuenta.
- Cada código tiene 96 bits aleatorios; Firestore guarda su hash, no el código en texto. La fecha de nacimiento se conserva mientras el perfil esté pendiente y se elimina cuando el estudiante canjea la invitación. Si no se canjea, solicita la eliminación del perfil por el contacto de privacidad del proyecto.
- Las contraseñas se validan en cliente y servidor y las administra Firebase Authentication; SafeGo no las guarda en Firestore.
- Las credenciales y los perfiles se administran mediante Firebase. Los contactos, lugares e historial de viajes siguen guardándose localmente por UID en cada teléfono.
- Las reglas niegan escrituras directas a clientes. Solo el padre puede leer los perfiles de hijos asociados a su cuenta; las funciones administran altas y reclamaciones.

Las fechas de nacimiento y la mayoría de edad son declaraciones del usuario, no una verificación de identidad. Sin un servicio externo de verificación documental, la app no puede demostrar la edad real ni la identidad legal del representante. Configura Firebase App Check y límites de abuso antes de un despliegue público.

La política de privacidad está en `android/privacidad/index.html`. Si cambias el uso o retención de datos, actualízala antes de publicar.