Pre-release of **MY OSM**, a free map app built on OpenStreetMap: no account, no ads, and no data sent to Google.

## Two APKs: with or without music controls
- `MY-OSM-0.1.0-alpha.141.apk` is the full app.
- `MY-OSM-0.1.0-alpha.141-no-music.apk` is the same app without the music card shown during navigation, and without the notification-listener service that card needs. In some countries, Play Protect blocks apps downloaded from a browser that declare this service, and we believe it is what blocked earlier versions. **Not confirmed on an affected phone yet**: feedback is welcome in issue #1.
- Both have the same signature, so either one installs over the other and keeps your data. The no-music edition offers the full one in **Settings › Navigation**.

## Check for updates
- **Menu › Check for updates** compares your version with the latest one on GitHub. If there is a newer one, it opens the download in your browser. The app never installs anything by itself.
- **Once a day when opening** is optional and off by default, because it contacts GitHub.
- All of this is hidden when an app store such as F-Droid installed the app: the store handles updates.

## The map opens on the world
The first launch shows the whole world instead of Paris. After that, the map reopens where you left it.

## Fixed
- Search results follow the language of the app.
- Public transport times are shown in the time zone of the stop, not of the phone.
- Searching from the world view no longer favours places near the centre of the map.

## Upgrading
- **From 0.1.0-alpha.22 or later:** installs over it normally. Offline maps, saved places, history and settings are kept.
- **From 0.1.0-alpha.16 or earlier:** uninstall first, which **erases downloaded offline maps, saved places, history and settings.**

## Docker
`ghcr.io/gris-s/my-osm:latest` moves to this version (it was at 0.1.0-alpha.124), so it also gets Visit mode, the faster search and the fixes of 0.1.0-alpha.137.

## Good to know
- **No API keys are bundled.** Optional free keys go in **Menu › API**.
- The interface is available in English and French.
- Android 7.0 (API 24) or later. Tested on an Android emulator for this release. This is an alpha: things may break.

## Files
`MY-OSM-0.1.0-alpha.141.apk`
SHA-256 `6ca7c46b52bf7df6f84497f48c3afbb9099acea3f2f6fcd15a48a248dcd05b94`

`MY-OSM-0.1.0-alpha.141-no-music.apk`
SHA-256 `bde872d0ff02006e7b7c45f3c5d0a01f79f7c972f8148df822b36390f8632019`
