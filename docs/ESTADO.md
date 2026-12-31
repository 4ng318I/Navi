# Estado de Navi

Actualizar este archivo al terminar cada tarea. Última actualización: 31-12-2026 (0.2.0-alpha.10).

## Objetivo
Conducir con avisos de atascos, accidentes, obras y cortes, sin Google. Uso: móvil con GrapheneOS, sin servicios de Google, sobre un soporte. Zona principal: Alemania.

## Entorno

| Qué | Dónde |
|---|---|
| Carpeta en el portátil (Windows) | `C:\Users\NEO\Proyectos\Navi` |
| Repositorio | https://github.com/4ng318I/Navi (rama única `main`) |
| Original (`upstream`) | https://github.com/Gris-S/my-osm |
| Descarga del APK (versiones firmadas) | https://github.com/4ng318I/Navi/releases |
| Clave de TomTom | https://my.tomtom.com → en la app, **Menü › API** |
| Archivo de firma `navi.jks` (tarea 2) | Fuera de la carpeta del proyecto y de GitHub |

**Dentro del proyecto:**

| Ruta | Contenido |
|---|---|
| `CLAUDE.md` | Reglas de trabajo |
| `docs/ESTADO.md` | Este archivo: estado y tareas |
| `app/src/` | Código de la app |
| `app/src/navigation/car/` | Navegación en coche: `useCarNavigation.ts` (sesión), `carRoute.ts` (rutas), `proposals.ts` (qué rutas se ofrecen), `RouteOptions.tsx` (elegirlas en el panel), `keepRoute.ts` (mantener la elegida), `carCamera.ts` (zoom) |
| `app/src/components/MapView.tsx` | El mapa y la cámara |
| `app/src/services/` | Conexiones: rutas, tráfico, claves |
| `app/src/i18n/`, `app/src/navigation/strings.ts` | Textos de pantalla |
| `app/src/config.ts` | Direcciones de los servicios y tiempos de espera |
| `app/tests/` | Pruebas |
| `apk/` | Envoltura Android |
| `.github/workflows/apk.yml` | Construcción del APK |

**Programas:** Git, VS Code con Claude Code y Node.js (versión 22 o posterior). El APK se construye en GitHub, así que Android Studio no hace falta. Solo la tarea 2 necesita Java (JDK) para crear la firma.

**No trabajar dentro de Proton Drive ni OneDrive:** la sincronización puede dañar el repositorio.

**Si `npm --prefix app test` falla de golpe en todos los archivos** con `Cannot read properties of undefined (reading 'config')`, no es el código: es la caché de dependencias de vite, que se rehace cuando cambia `package.json` o aparece un `import` nuevo, y los 58 procesos en paralelo se pisan al reconstruirla. Lanza una sola prueba (`npx vitest run tests/areaInfo.test.ts`) para rehacerla y repite la batería completa.

## Comprobado en el móvil (versión 0.2.0-alpha.1)
- ✅ Se instala junto a MY OSM.
- ✅ Encuentra la ubicación.
- ✅ Calcula y dibuja la ruta en coche.
- ✅ Con una clave de TomTom correcta, desaparece el error 401 al pulsar Start.
- ❌ Tras pulsar Start, el mapa no se acerca a la posición — **corregido en 0.2.0-alpha.4, falta probarlo en el móvil** (tarea 1).

## Hecho en el código
- Límite de 20 s al calcular rutas (`app/src/services/deadline.ts`) y 45 s para el GPS.
- El panel muestra la ruta de TomTom sin esperar a OSRM.
- 0.2.0-alpha.2: mensajes claros para los errores 401 y 403 de TomTom, y sin rueda girando cuando hay un error. Sin probar en el móvil.
- 0.2.0-alpha.3: `npm audit fix` en `app/`. Quedan 4 avisos moderados, solo de herramientas de desarrollo (`glob` y `minimatch`, a través de `workbox-build` y `vite-plugin-pwa`): arreglarlos exige bajar `vite-plugin-pwa` a 1.1.0, un cambio incompatible. `npm audit --omit=dev` sigue en 0, así que nada de eso entra en el APK.
- 0.2.0-alpha.4: el mapa se acerca al empezar a conducir (tarea 1). Sin probar en el móvil.
- 0.2.0-alpha.5: **aviso cuando la ruta no tiene tráfico en vivo.** Dos agujeros, los dos tapados:
  - *Sin clave de TomTom*, la ruta se calcula con OSRM (`route.live === false`), que no sabe nada de atascos ni cortes. El aviso vivía en la pantalla de elección (`car.noKeyHint`), pero sin clave solo hay una ruta y desde la alpha.4 esa pantalla ya no aparece: el aviso no se podía leer. Ahora está en el bandeau de guiado, fijo todo el trayecto.
  - *Con clave*, si la reevaluación periódica falla (red, cuota, 429) solo se anotaba `car.reevaluate.error`. Pasados **10 minutos** sin datos válidos, el bandeau dice «Tráfico sin actualizar desde hace X min». Cuentan como válidos el cálculo de una ruta con tráfico y cada reevaluación correcta; un fallo no cuenta. El aviso aparece **aunque no llegue una posición nueva** (temporizador propio, `trafficCheckDelay`) y desaparece en cuanto el tráfico vuelve.
  - La decisión es una función pura, `app/src/navigation/car/trafficHealth.ts`. Pruebas en `app/tests/carTrafficWarning.test.ts`, que **renderiza el panel de verdad** (`react-dom/server`): si se quita el aviso del panel, la prueba falla.
  - Comprobado en el navegador, a tamaño de móvil (412 × 915) y sin clave: la navegación arranca directa, no aparece la barra de elección y el aviso se lee en naranja bajo la maniobra, también con la simulación de conducción en marcha. El caso «sin actualizar» no se ha podido ver así: sin clave nunca hay tráfico que caduque.
- 0.2.0-alpha.6: **zonas negras del mapa, número de casa y solo español y alemán.** Sin probar en el móvil.
  - *Zonas negras.* No faltan mapas ni otra app: el mapa llega por internet (OpenFreeMap). Si un trozo fallaba al cargar, el motor del mapa (MapLibre) no lo volvía a pedir mientras seguía en pantalla; y si Android decía «sin red» por un momento, se guardaba un trozo vacío como si fuera bueno. Ahora se vuelve a pedir solo, a los 2 s y luego cada vez más espaciado (30 s como mucho), y enseguida al volver la red (`tileRetry.ts`, `missingTiles.ts`, `nativeTiles.ts`). Reproducido y corregido **en el navegador**, con fallos provocados; no se ha comprobado que sea la única causa en el móvil. Sin cobertura y sin zona descargada, el mapa sigue sin poder verse.
  - *Destino.* Si OpenStreetMap no conoce el número de la casa, la búsqueda devolvía la calle sin decirlo, y el destino caía en mitad de ella. Ahora lo avisa en naranja en la lista, en la ficha y en el panel de ruta. La dirección de la ciudad escrita pasa delante de otra igual más cercana. **La posición exacta sigue dependiendo de OpenStreetMap**: el aviso no la mejora. Posible mejora, sin decidir: buscar las direcciones con TomTom (recibiría lo que se escribe).
  - *Idiomas.* Español por defecto y alemán, en pantalla, voz y notificaciones. El francés queda solo como referencia para programar (`fr.ts`), no entra en la app. Los nombres del mapa salen como en el lugar («München», no «Munich»).

- 0.2.0-alpha.7: **el mapa negro al conducir, gasolineras, tráfico y solo alemán.** Pedido tras probar la alpha.6. **Probada en el móvil: «ha funcionado correctamente»** (31-12-2026); el usuario la seguirá probando en viajes.
  - *Mapa negro.* La alpha.6 no lo arregló: la causa principal no era la carga. Al empezar la ruta, la app cambiaba la vista por satélite por el plano oscuro, que casi no tenía contraste, y se acercaba el doble de lo previsto (cuenta hecha con otro tamaño de imagen de mapa), con la imagen a la mitad de nitidez. Ahora se mantiene la vista elegida (el satélite lleva calles y nombres encima), el plano oscuro tiene calles claras, el zoom muestra más camino y la imagen es más nítida. Comparado en el navegador con el mapa real de Augsburg y Kissing.
  - *Gasolineras y tráfico.* La app los ocultaba a propósito al conducir. Ahora se ven. Las gasolineras salen siempre; los precios, si están activados en «Modi» (comprobado: hay precios para Alemania). El color del tráfico sale si la capa está encendida y hay clave de TomTom; **no comprobado, porque hace falta una clave**. Si TomTom lo rechaza, ahora lo dice.
  - *Idioma.* Solo alemán, sin selector.
- 0.2.0-alpha.8: **revisión completa de la app** (fallos al conducir y limpieza de lo francés). Sin probar en el móvil.
  - *Salidas y bifurcaciones.* Varios avisos de TomTom («TAKE_EXIT», «ENTRANCE_RAMP», «BEAR_LEFT»…) salían como «Geradeaus weiterfahren» o sin lado. Ahora cada aviso documentado por TomTom tiene su texto, con el número de salida completo («73b»).
  - *Hora de llegada.* Un atasco que desaparecía seguía contando en la hora de llegada.
  - *GPS.* Una posición imprecisa (salida de túnel, garaje) ya no provoca un recálculo desde un punto falso, y sin señal sale «Kein genaues GPS-Signal».
  - *Antes de salir.* Si no hay clave o TomTom no responde, el panel de la ruta dice que el tiempo no cuenta el tráfico.
  - *Fuentes solo francesas, apagadas y no borradas* (`FRENCH_SOURCES` en `app/src/config.ts`): Bison Futé, direcciones BAN, mapas y fotos del IGN, precios oficiales franceses, avisos de Météo-France y radares. Algunas recibían la posición o la búsqueda. Los precios de gasolina en Alemania vienen de Pumperly y siguen.
  - *Sincronización, oculta* (elección del usuario): necesita un servidor propio. Con ella se quitan de Android su enlace y el tráfico sin cifrar.
  - *Idiomas de búsqueda:* 4 de los 69 incluidos (alemán, inglés, español y francés); el APK pesa menos.
- 0.2.0-alpha.9: **aviso de radares antes de salir.** Sin probar en el móvil.
  - El panel de la ruta en coche dice «Achtung: X feste Blitzer auf dieser Route» y en qué sitios (distancia, carretera, localidad y límite). También salen en el mapa.
  - **Al pulsar Start desaparecen, sin avisos ni sonido, y así debe seguir:** en Alemania está prohibido usar avisos de radar al conducir (§ 23 Abs. 1c StVO, 75 € y un punto). Mirarlos antes del viaje está permitido.
  - Lista del 31 de diciembre de 2026: 5.208 radares; 4.536 con límite y 2.752 con el sentido controlado. Los demás pueden mirar al otro carril. Visto en el navegador con los de la B300 en Augsburg: salen antes de Start y no después.
  - La lista viene de OpenStreetMap y va dentro de la app, así que la ruta no se envía a nadie. Puede estar incompleta y no incluye radares móviles. Se renueva con `node app/scripts/build-radars-de.mjs`, una o dos veces al año.
  - Quitado del menú el botón «Einen Kaffee spendieren»: el dinero era para Gris-S. El crédito sigue en «Quellen und Lizenzen».
- 0.2.0-alpha.10: **hasta tres rutas para elegir al poner un destino.** Sin probar en el móvil ni con respuestas reales de TomTom (hace falta una clave).
  - *Causa.* La app ya pedía alternativas a TomTom, pero solo las enseñaba si había peajes; en Alemania las tiraba y salía siempre una.
  - *Ahora.* En el panel y en el mapa: «Schnellste» y, si existen, «Kürzeste», «Weniger Ampeln» o «Alternative». Cada una dice minutos, km, retraso por atasco, semáforos y pasos a nivel. Se toca una y **Start** sale por ella.
  - *Si solo hay una,* lo dice: «TomTom findet keine andere sinnvolle Route». Sin clave de TomTom sigue habiendo una sola ruta. Con «Abfahrt um» o «Ankunft um» tampoco se comparan.
  - *La elegida se mantiene* (`keepRoute.ts`). Antes, cualquier recálculo volvía a la más rápida. Solo cambia si el tráfico ahorra 2 minutos más de lo que ya se aceptó perder. Tras un desvío se busca la que mejor vuelve a ella. Si TomTom no puede seguirla al salir, va por la más rápida y lo avisa.
  - *Semáforos y pasos a nivel:* lista de OpenStreetMap dentro de la app, así que la ruta no se envía a nadie. Es aproximada («~»). TomTom no permite evitar semáforos ni trenes: la app cuenta los de cada ruta y propone la que tiene menos. No sabe si una barrera está bajada. Se renueva con `node app/scripts/build-stops-de.mjs`. **De momento solo cubre la mitad sur de Alemania** (hasta la latitud 51°: Colonia, Fráncfort y Erfurt entran justo): el servidor de OpenStreetMap rechaza muchas peticiones. En una ruta que salga de ahí no se dicen semáforos ni pasos a nivel; las demás comparaciones siguen.
  - Consultas a TomTom: 2 al poner el destino (antes 1) y 1 al salir (antes 2); una más si hay peaje. El total no sube, salvo si se mira un destino y no se sale.

## Pendiente, por orden

### 1. El mapa no se acerca al empezar a conducir — hecho en 0.2.0-alpha.4

**Causa, confirmada en el código** (no solo probable):

1. `Start` no arrancaba la navegación, abría la pantalla de elección (`status === "choosing"`), y mientras tanto `useCarNavigation.ts` devolvía `camera: null` a propósito. Sin tocar una burbuja del mapa, el mapa no se acercaba nunca.
2. Aunque se tocara la burbuja, la cámara esperaba el **primer relevo del GPS**: `if (!active || !fix || !cameraCenter) return null`. Hasta entonces el mapa se quedaba con el encuadre del panel de ruta — toda la ruta en pantalla.

**Hecho:**

- **Con una sola ruta, Start arranca directo.** El arranque sale del `.then()` del cálculo de propuestas, en cuanto se sabe que solo hay una (`useCarNavigation.ts`). No se confunde con la etiqueta «sin peaje»: `proposals.ts` solo devuelve una propuesta cuando el trayecto **más rápido** no cruza ningún peaje (no hay otro camino que ofrecer) o cuando no hay clave de TomTom. Los tres casos están en `app/tests/carStart.test.ts`.
- **Con varias rutas, un botón grande abajo** («Schnellste Route nehmen», `RouteChoice.tsx`): sale por la más rápida y dice su duración y su peaje. Las burbujas del mapa siguen ahí: comparar es posible, ya no obligatorio.
- **Mientras el GPS da la primera posición, el mapa se centra en la última conocida**, con el zoom de conducción (`drivingCenter` en `carCamera.ts`; `App.tsx` pasa `geolocation.position` al hook). Sin flecha en ese momento: un marcador sobre una posición caducada engaña más de lo que ayuda.
- El seguimiento con zoom de conducción y la vuelta sola tras mover el mapa con el dedo no se han tocado: ya funcionaban (`RECENTER_AFTER_MS`, 5 s).

**Falta probarlo en el móvil** (ver abajo, «Qué probar en el móvil»).

### 2. Firma definitiva — hecha
La primera versión con ella es la [v0.2.0-alpha.5](https://github.com/4ng318I/Navi/releases/tag/v0.2.0-alpha.5). Desde ahí, cada versión nueva sale en **Releases** y se instala encima sin perder la clave ni los ajustes.

`navi.jks` y su contraseña, guardados en dos sitios seguros y nunca en GitHub: si se pierden, no se podrá actualizar la app instalada. Si faltaran los secretos de GitHub (`NAVI_KEYSTORE_BASE64`, `NAVI_KEYSTORE_PASSWORD`), la ejecución de Actions acaba igual en verde, pero con «Clave de firma» saltada y sin Release.

### 3. Obras y cortes de las autopistas alemanas
Fuente: Autobahn GmbH, `https://verkehr.autobahn.de/o/autobahn`, gratis y sin clave (`roadworks`, `warning`, `closure`). Cubre solo autopistas.
**Por comprobar:** formato actual, acceso desde la app (CORS) y condiciones de uso. Puntos de partida: `app/src/services/traffic.ts`, `useRouteEvents` y la lista de sitios permitidos en `app/src/security.ts`.

### 4. Idioma — hecho en 0.2.0-alpha.7
Solo alemán, voz incluida. El español se probó en la alpha.6 y se quitó a petición del usuario.

### 5. Encontrado en la revisión del 31-12-2026, sin hacer
- Si TomTom falla con la clave puesta (cuota agotada, avería), la app no calcula otra ruta. Debería usar OSRM con el aviso «Kein Live-Verkehr».
- Si falla la comprobación de la ruta actual, se descarta una ruta mejor aunque exista (`Promise.all` en `useCarNavigation.ts`). Puede tener que ver con los cortes; no confirmado.
- Los avisos de voz se ponen en cola: «abbiegen» puede llegar tarde detrás de un aviso de atasco (`SpeechPlugin.java`). Falta medirlo en el móvil.
- La navegación en coche no sigue si la app pasa a segundo plano (una llamada).
- Actualizar Capacitor a 8.7, React a 19.3.1 y MapLibre a 6.23, cada uno por separado. En `apk/`, `npm audit fix`: los avisos vistos son de herramientas de construcción, no de la app.
- MY OSM (original): revisado el 31-12-2026, sin nada nuevo que incorporar.

### 6. Comprobaciones
- ¿Cambia de ruta sola cuando aparece un corte?
- Icono propio, para distinguirla de MY OSM.

## Qué probar en el móvil (0.2.0-alpha.10)

### Rutas alternativas

1. Pon un destino en coche a 10-30 km. En unos segundos deben salir dos o tres rutas en el panel y en el mapa.
2. Toca la segunda: se marca en azul en el mapa y cambian los minutos de arriba.
3. Pulsa **Start**: debe guiar por esa, sin preguntar nada más. Si sale «Gewählte Route nicht möglich», anotarlo.
4. Conduce más de 3 minutos: no debe volver sola a la rápida, salvo aviso de tiempo ganado.

### Radares antes de salir

1. Pon un destino en coche por una carretera donde conozcas un radar fijo. Bajo la duración debe salir en naranja «Achtung: … Blitzer auf dieser Route», con la lista de sitios, y el radar en el mapa.
2. Pulsa **Start**: el aviso y los radares deben desaparecer.

### Revisión de la alpha.8

1. **Salida de autopista.** Al acercarse a la salida debe decir «Ausfahrt …» (con número si lo tiene), nunca «Geradeaus weiterfahren».
2. **GPS.** En un garaje o túnel, a los pocos segundos debe salir en naranja «Kein genaues GPS-Signal…», y quitarse sola al recuperar la señal, sin recalcular a un sitio raro.
3. **Tráfico.** Con la clave puesta, el panel de la ruta no debe mostrar «Kein Live-Verkehr». Si sale, TomTom no ha respondido.
4. **Menús.** En **Menü › API** solo quedan TomTom y Mapillary, y ya no está «Synchronisation».
5. **Gasolineras.** Los precios siguen saliendo.

### Mapa al conducir, gasolineras, tráfico e idioma

1. **Mapa.** Pon un destino y pulsa **Start** con la vista por satélite: deben seguir viéndose casas y árboles, con las calles encima. Repite con el plano normal: calles claras sobre fondo gris azulado, nunca negro.
2. **Gasolineras.** Al conducir cerca de una debe salir su icono. Con «Modi» › combustible activado, sale el precio.
3. **Tráfico.** Con la capa «Verkehr» encendida y la clave puesta, las calles deben tener color. Si sale un aviso rojo de TomTom, anotar el número.
4. **Idioma.** Todo en alemán; en «Einstellungen» ya no hay selector de idioma.
5. **Zonas sin cargar.** Modo avión unos segundos, mover el mapa y quitarlo: lo que falte debe rellenarse solo en menos de medio minuto.
6. **Destino.** Si sale en naranja «Ohne Hausnummer…», OpenStreetMap no conoce esa casa.

### Tarea 1 — el mapa se acerca al empezar a conducir

**Sigue sin probarse en el móvil.** Lo que solo se ve conduciendo:

1. **Ruta corta sin autopista de peaje** (lo más habitual). Pon destino, pulsa **Start**: la app no debe enseñar la barra de elección; el mapa se acerca solo a tu posición, en vista de conducción, y aparece la flecha. **Ningún gesto de zoom, ningún toque en el mapa.**
2. **Ruta larga con peaje** (por ejemplo cruzando Alemania por una autopista francesa de peaje, o cualquier trayecto donde salgan varias burbujas). Abajo debe salir un **botón azul grande** con «Schnellste Route nehmen» y, debajo, la duración y el peaje. Al pulsarlo arranca la navegación y el mapa se acerca. Las burbujas de las rutas siguen en el mapa: tocarlas dos veces también arranca, como antes.
3. **Primer arranque con el GPS frío.** Pulsa Start nada más abrir la app: el mapa debe acercarse a la última posición conocida enseguida (sin flecha todavía) y la flecha aparece cuando el GPS responde.
4. **Mover el mapa con el dedo mientras conduces**: a los 5 segundos sin tocar debe volver solo a la posición.

### Aviso de tráfico (0.2.0-alpha.5)

1. **Sin clave de TomTom** (quítala en **Menü › API**, o usa un móvil donde no la hayas puesto). Pon destino y pulsa **Start**: la navegación arranca directa y, **bajo la maniobra**, debe verse en naranja con un triángulo «Kein Live-Verkehr: ohne Staus und Sperrungen». No debe tapar la maniobra ni irse solo: tiene que seguir ahí al cabo de varios minutos y después de un recálculo.
2. **Al llegar al destino**, el aviso desaparece y el bandeau solo dice que has llegado.
3. **Con clave correcta**, al empezar **no** debe haber ningún aviso.
4. **Con clave y sin red** (modo avión a los pocos minutos de salir, o datos cortados): pasados **10 minutos** debe aparecer «Verkehr seit 10 min nicht aktualisiert», y el número sube cada minuto. Al recuperar la red, en menos de tres minutos (la reevaluación es cada 3) el aviso debe desaparecer solo. Es el punto más largo de probar y el único que no se ha podido ver fuera del móvil.

## Decisiones tomadas
- **Sin Android Auto.** Habría que rehacer la navegación en código nativo y Android Auto bloquea las apps de navegación que no vienen de Google Play.
- **TomTom para el tráfico**, con la clave de cada usuario. La clave se guarda en el móvil, nunca en el código.
- **El permiso «Benachrichtigungszugriff» no hace falta.** Solo sirve para mostrar la música.
