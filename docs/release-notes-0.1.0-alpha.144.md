Pre-release of **MY OSM**, a free map app built on OpenStreetMap: no account, no ads, and no data sent to Google.

## New since 0.1.0-alpha.143
- **Fixed: linking a device could lose a GPX track.** Every device has a Favourites folder. When linking, the server's one replaced the device's, and a GPX track saved in it was erased. Both are now kept. Saved places were never affected. **If you use sync, update before linking another device.**
- **Check for updates** moved from the menu to the bottom of **Settings**.
- **Documentation: HTTPS with Tailscale.** A step-by-step guide and a ready-made compose file give your server an `https://` address without a domain name.

## Sync with your own server
- The app can sync with **your own MY OSM Docker server**: saved folders and places (GPX tracks included), visits, trips, home and work.
- Every device keeps its own copy and works offline, then catches up when the server is reachable again. If two devices change the same item, the latest change wins.
- It is **off until you link a device**: in the Docker version, **Menu › Sync**, turn it on, then **Add a device** gives an address and a code to enter in the app. The code works once, for 10 minutes.
- You can remove a device at any time. It keeps its data.
- **The Android app needs an `https://` address with a certificate the phone trusts.** A plain `http://` address or a self-signed certificate is refused. No domain name? [Tailscale](https://github.com/Gris-S/my-osm/blob/main/docker/README.md#https-without-a-domain-name-tailscale) is one free way to get one. It is optional.
- Offline maps, API keys and settings are not synced. The server's copy is stored unencrypted in its volume.

## Docker
`ghcr.io/gris-s/my-osm:latest` moves to this version. **Sync needs a volume**; without it, sync stays off and everything else works as before. Add to your compose file:

```yaml
services:
  my-osm:
    volumes:
      - my-osm-data:/srv/my-osm/data

volumes:
  my-osm-data:
```

Turn sync on before exposing the server: the first browser to do so is linked without a code. More in `docker/README.md`.

## Two APKs: with or without music controls
- `MY-OSM-0.1.0-alpha.144.apk` is the full app.
- `MY-OSM-0.1.0-alpha.144-no-music.apk` leaves out the music card and its notification-listener service, which we believe makes Play Protect block the app in some countries. **Not confirmed on an affected phone yet**: feedback is welcome in issue #1.
- Both have the same signature, so either one installs over the other and keeps your data.

## Upgrading
- **From 0.1.0-alpha.22 or later:** installs over it normally. Offline maps, saved places, history and settings are kept.
- **From 0.1.0-alpha.16 or earlier:** uninstall first, which **erases downloaded offline maps, saved places, history and settings.**

## Good to know
- **No API keys are bundled.** Optional free keys go in **Menu › API**.
- The interface is available in English and French.
- Android 7.0 (API 24) or later. Sync was tested between a desktop browser and a Pixel 8, over Tailscale. This is an alpha: things may break.

## Files
`MY-OSM-0.1.0-alpha.144.apk`
SHA-256 `98b853968a2b07aa4afff99749a2890b7c1e86d7ddb02594d86ec0e9dec3b182`

`MY-OSM-0.1.0-alpha.144-no-music.apk`
SHA-256 `bc42a1a334a4d27ef103c1dd6b9f9614ac67c870340ee4004430c55918ccdcda`
