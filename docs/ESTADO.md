# Estado de Navi

Actualizar este archivo al terminar cada tarea. Última actualización: 31-12-2026.

## Objetivo
Conducir con avisos de atascos, accidentes, obras y cortes, sin Google. Uso: móvil con GrapheneOS, sin servicios de Google, sobre un soporte. Zona principal: Alemania.

## Comprobado en el móvil (versión 0.2.0-alpha.1)
- ✅ Se instala junto a MY OSM.
- ✅ Encuentra la ubicación.
- ✅ Calcula y dibuja la ruta en coche.
- ✅ Con una clave de TomTom correcta, desaparece el error 401 al pulsar Start.
- ❌ Tras pulsar Start, el mapa no se acerca a la posición (tarea 1).

## Hecho en el código
- Límite de 20 s al calcular rutas (`app/src/services/deadline.ts`) y 45 s para el GPS.
- El panel muestra la ruta de TomTom sin esperar a OSRM.
- 0.2.0-alpha.2: mensajes claros para los errores 401 y 403 de TomTom, y sin rueda girando cuando hay un error. Sin probar en el móvil.

## Pendiente, por orden

### 1. El mapa no se acerca al empezar a conducir
**Lo que se ve:** tras Start hay que hacer zoom con los dedos.

**Causa probable, sin confirmar en el móvil:** Start no inicia la navegación. Abre una pantalla para elegir ruta (`status === "choosing"`), y hay que tocar una burbuja del mapa. Hasta entonces `useCarNavigation.ts` devuelve `camera: null` a propósito.

**Propuesta:** empezar directamente si solo hay una ruta. Si hay varias, poner abajo un botón grande que arranque con la más rápida y mantener las burbujas. No tratar como «única ruta» el caso de una propuesta sin peaje sin revisar `proposals.ts`.

**Si ya se había tocado la burbuja:** la cámara también espera la primera posición de `useNavPosition` (`if (!active || !fix || !cameraCenter) return null`). Usar mientras tanto la posición ya conocida del panel. Ver también `ZOOM_DEFAULT` en `carCamera.ts` y `easeNavCamera` en `MapView.tsx`.

**Terminado cuando:** desde Start hasta ver la flecha de cerca hay como mucho un toque, y ningún gesto de zoom.

### 2. Firma definitiva
Sin ella, cada versión obliga a desinstalar y se pierden la clave y los ajustes. El flujo ya está preparado. La clave la crea el usuario en su ordenador, fuera de la carpeta del proyecto (necesita un JDK):

```powershell
keytool -genkeypair -v -keystore navi.jks -alias navi -keyalg RSA -keysize 4096 -validity 10000
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\navi.jks")) | Set-Clipboard
```

En GitHub, **Settings → Secrets and variables → Actions**, crear `NAVI_KEYSTORE_BASE64` (lo copiado) y `NAVI_KEYSTORE_PASSWORD` (la contraseña elegida). Guardar `navi.jks` y la contraseña en dos sitios seguros: si se pierden, no se podrá actualizar la app instalada.

Con los secretos creados, cada versión nueva sale en **Releases**. El primer APK firmado exige desinstalar el de prueba.

### 3. Obras y cortes de las autopistas alemanas
Fuente: Autobahn GmbH, `https://verkehr.autobahn.de/o/autobahn`, gratis y sin clave (`roadworks`, `warning`, `closure`). Cubre solo autopistas.
**Por comprobar:** formato actual, acceso desde la app (CORS) y condiciones de uso. Puntos de partida: `app/src/services/traffic.ts`, `useRouteEvents` y la lista de sitios permitidos en `app/src/security.ts`.

### 4. Español
Añadirlo en `app/src/i18n/` y `app/src/navigation/strings.ts`, incluida la voz.

### 5. Comprobaciones
- ¿Cambia de ruta sola cuando aparece un corte?
- Avisos de radar: en Alemania está prohibido usarlos al conducir. Comprobar si muestran algo allí y dejarlos desactivados.
- Icono propio, para distinguirla de MY OSM.

## Decisiones tomadas
- **Sin Android Auto.** Habría que rehacer la navegación en código nativo y Android Auto bloquea las apps de navegación que no vienen de Google Play.
- **TomTom para el tráfico**, con la clave de cada usuario. La clave se guarda en el móvil, nunca en el código.
- **El permiso «Benachrichtigungszugriff» no hace falta.** Solo sirve para mostrar la música.
