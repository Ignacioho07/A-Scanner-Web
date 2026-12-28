# A-Scanner Ultra v8.1 — Web/PWA

La interfaz principal es `radar.html`: Radar, Alertas, Resultados y Perfil. Landing y flujo de acceso existentes apuntan a la app; Telegram queda en Perfil. Se conserva el checkout actual, precio y `exito.html`.

## Revisión local offline

Node >=22. En PowerShell, desde este repositorio:

```powershell
npm.cmd ci --ignore-scripts
npm.cmd test
$env:REVIEW_OFFLINE='true'
npm.cmd start
```

Abrir `http://127.0.0.1:5500/` y `radar.html`. Este modo pertenece sólo al servidor de herramientas local; sustituye autenticación/datos por estados vacíos explícitos. No usa usuarios, tokens o precios ficticios como si fueran reales. No debe usarse como servidor de producción ni como validación de autenticación.

Para integración posterior en entorno aislado, salir del proceso y desactivar la opción de revisión offline. Ajustar `API_BASE` en `app-config.js` al backend aislado antes de abrir la app. La URL conservada en el archivo es la del backend existente; no se llamó durante las pruebas. Firebase Auth conserva la configuración pública original; no contiene una credencial Admin. Configurar el dominio local/de ensayo en Firebase Auth si corresponde.

## PWA y privacidad

Manifest con identidad v8.1, standalone, scope relativo e iconos 192/512/maskable derivados del logo existente. Safe areas, navegación táctil, reduced motion, foco visible y modal de acceso navegable con teclado.

El service worker sólo precachea una lista explícita de assets estáticos. No cachea API, Authorization, Firebase, `firebase-client.js`, `app-config.js`, HTML autenticado ni respuestas privadas. Navegación sin red muestra `offline.html`. Cada release de assets debe actualizar la constante CACHE. No usar caché de CDN para `/v1`.

La app no escribe observaciones ni ID tokens en localStorage/IndexedDB propios. Firebase Auth mantiene su persistencia estándar preexistente. Se limpia el DOM al cambiar de usuario, cerrar sesión o perder verificación de acceso. El ID opaco del dispositivo se guarda en sessionStorage; su token lo gestiona el SDK de Messaging. No confundir ese ID con el token.

## Push y Telegram

`PUSH_VAPID_PUBLIC_KEY` es configuración pública exportada desde `app-config.js`, no una ENV de servidor. Se entrega vacía; obtenerla de Firebase → Configuración del proyecto → Cloud Messaging → Web Push certificates, sin copiar claves privadas. El SDK de Firebase se mantiene en la versión existente. Backend y permiso del navegador deben habilitar la capacidad; no se pide permiso al cargar. Sólo el botón Habilitar inicia el flujo. HTTPS o localhost y un navegador compatible son necesarios.

Alta, baja y preferencias están implementadas. El service worker entiende mensajes data-only con el tipo esperado y presenta texto genérico; tocar la notificación abre Alertas, que exige sesión/Premium. No se activó un publicador automático. Revisar el README del backend para los controles de servidor y el trabajo externo pendiente. En iOS, comprobar instalación en pantalla de inicio y compatibilidad de Push; no se verificó un dispositivo físico en esta entrega.

Telegram conserva `/generar-acceso-vip`, con enlace validado HTTPS/t.me. No es requisito para navegar, consultar datos ni ver resultados. La UI bloquea el acceso opcional durante lectura Shadow. Desactivar la preferencia no expulsa al usuario del grupo existente; se indica en pantalla.

## Alcance de datos

Sólo DTO del backend autenticado, nunca consultas directas a Firestore. Las tarjetas pueden representar observaciones históricas de investigación; se muestra timestamp ART y modo Shadow/Live. Estado de rueda UNVERIFIED se presenta como no verificado. No se inventa un estado abierto/cerrado ni un precio cuando falta información.

Historial limitado y declarado; outcomes tipados y observaciones verificadas. FLOW muestra actividad, nunca rentabilidad. Relevancia traduce la categoría existente (MODERADA → Media, EXCEPCIONAL → Muy alta); no recalcula scores.

Pruebas: `npm test` usa DOM simulado y controladores de red falsos, sin servicios reales. La navegación móvil visual, instalación y Push en dispositivos físicos requieren revisión manual antes de publicar. No hubo deploy ni merge.
