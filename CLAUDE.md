# Navi — reglas para Claude Code

Navi es un navegador para el coche en Android, sin Google, con tráfico en vivo de TomTom.
Es un fork de [MY OSM](https://github.com/Gris-S/my-osm), de Gris-S (GPL-3.0-or-later).

**Antes de empezar, lee `docs/ESTADO.md`** (entorno y rutas, qué funciona, qué falta y en qué orden).
Antes de tocar una parte del código, lee solo su sección en `app/CLAUDE.md` (4.700 líneas, en francés): búscala con `grep -n "^#" app/CLAUDE.md`.

Estas reglas prevalecen sobre las del original, que siguen al final.

## Con el usuario
- Respuestas en español, breves y sin jerga. No es programador.
- No inventar: si algo no se ha comprobado, decirlo. Señalar errores y riesgos reales, sin críticas de relleno.
- Hacer el trabajo completo, sin dejar ramas sin subir. Al final, lista ✅/❌ con la prueba de cada punto.
- Lo que solo se puede ver en el móvil lo prueba él: decir exactamente qué debe tocar y qué debe ver.

## Código
- Cambios pequeños y aislados, para poder incorporar mejoras del original. No reformatear ni renombrar archivos.
- El código va en `app/`. `apk/` es solo la envoltura Android.
- Textos de pantalla en `app/src/i18n/` y `app/src/navigation/strings.ts`, siempre en todos los idiomas.
- Cada fallo corregido lleva su prueba en `app/tests/` cuando se pueda probar sin móvil.
- Antes de cada commit, todo en verde: `npm --prefix app test`, `npm --prefix app run lint` y `npm --prefix app run build`.

## Versiones y APK
- Subir la versión en cada entrega: `0.2.0-alpha.N` en `app/package.json` y `app/package-lock.json`.
- El APK lo construye GitHub Actions (`.github/workflows/apk.yml`) al subir a `main`. No hace falta Android Studio.
- Después de subir, comprobar que la ejecución de Actions termina bien.
- `docs/RELEASE.md`, `docs/fdroid`, `fastlane/` y `docker/` son del proyecto original: no se siguen ni se actualizan.
- No se publica la imagen Docker y no se usa `outils/save.sh`: el historial de Git es la copia de seguridad.
- Identificador: `io.github.x4ng318i.navi`. No cambiarlo nunca: Android la trataría como otra app. El paquete Java sigue siendo `org.osmlocal.plans`.

## No hacer nunca
- Subir claves, contraseñas o el archivo de firma (`*.jks`). El repositorio es público.
- Pedir al usuario que pegue una clave en el chat.
- Quitar el crédito a Gris-S o cambiar la licencia GPL.
- Añadir servicios de Google.
- Presentar una ruta sin tráfico como si lo tuviera en cuenta.

## Incorporar cambios del original
`git fetch upstream` y `git merge upstream/main` en una rama aparte. Resolver conflictos conservando lo de Navi, pasar las pruebas y unir a `main`. No recuperar `.github/workflows/docker.yml`.

---

# Reglas del proyecto original

# MY OSM — consignes pour Claude

- **Plan du projet :** voir `README.md` à la racine.
- **Règles techniques et décisions d'architecture :** `app/CLAUDE.md` — à lire avant
  de toucher au code.
- **Le code ne se modifie que dans `app/`.** `apk/` n'est que l'enveloppe Android.
- **À chaque modification, monter la version** sans attendre qu'on la demande :
  `version` dans `app/package.json`, au format `0.1.0-alpha.N` tant qu'on est en
  alpha (N + 1). Elle s'affiche au bas du menu principal et l'APK la reprend.
- **Après chaque grosse modification, faire une sauvegarde** sans attendre qu'on
  la demande : `outils/save.sh "description-courte"`.
- **Après une modification qui touche l'APK,** reconstruire (`cd apk && npm run apk`,
  après `source ~/.local/share/android-env.sh`) : l'APK à jour arrive dans
  `livrables/`. Pour une version **à partager** (non débogable, sans outils de
  diagnostic) : `npm run apk:release` → `livrables/MY-OSM.apk`.
- **Version Docker (`docker/`)** : l'application web servie par nginx, pour grand
  écran, **sans le mode course** (`OSM_TARGET=docker` → `__RUN_MODE__` faux).
  **Tout changement de la version téléphone se reporte sur la version Docker**
  (demande explicite, 28 septembre 2026) : vérifier qu'il marche aussi dans
  l'image et dans la mise en page grand écran (`hooks/useWideLayout.ts`,
  `styles/ui/wide.css` — jamais active dans l'APK). Construire et essayer :
  `podman build -f docker/Dockerfile -t localhost/my-osm:dev .` puis
  `podman run -d -p 18080:8080 --read-only --tmpfs /tmp --cap-drop ALL localhost/my-osm:dev`
  (ouvrir `http://127.0.0.1:18080`, pas `localhost`). Le relais du trafic existe
  en trois exemplaires qui doivent rester d'accord : `vite.config.ts`,
  `CONFIG.RELAY_TARGETS` et `docker/myosm.conf.template` ; la politique de
  contenu en deux : `src/security.ts` et `docker/security-headers.conf`.
- **Publier la version Docker** : pousser sur `main`, qui construit la
  **release** `ghcr.io/gris-s/my-osm:latest`, plus le tag de la version
  (`0.1.0-alpha.N`, lu dans `app/package.json`) et `sha-…`
  (`.github/workflows/docker.yml`). **Plus de canal `test`** (demande
  explicite, 29 septembre 2026) : les outils de mise à jour de l'utilisateur
  ne proposaient rien, faute d'un `latest` qui bouge.
