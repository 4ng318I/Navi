Pre-release of **MY OSM**, a free map app built on OpenStreetMap: no account, no ads, and no data sent to Google.

## New since 0.1.0-alpha.144
- **Link your phone with a QR code.** In the Docker version, **Menu › Sync › Add a device** now shows a QR code. Scan it with the phone's camera, tap **Open the app**, confirm: done. Typing the address and code still works.
- **A plain `http://` address now works at home.** Local network addresses such as `192.168.1.20:8080` are accepted, so sync no longer needs a certificate on your own Wi-Fi. On the internet, `https://` is still required.
- **Clearer messages** when the address is wrong, when it is `localhost`, or when the server can't be reached.

## Sync with your own server
- The app can sync with **your own MY OSM Docker server**: saved folders and places (GPX tracks included), visits, trips, home and work.
- Every device keeps its own copy and works offline, then catches up when the server is reachable again. If two devices change the same item, the latest change wins.
- It is **off until you link a device**: in the Docker version, **Menu › Sync**, turn it on, then **Add a device** shows a QR code, plus an address and a code to enter by hand. The code works once, for 10 minutes.
- You can remove a device at any time. It keeps its data.
- **At home**, `http://` is enough, but it is not encrypted: anyone on the same network could read what is synced. **Away from home**, you need an `https://` address with a certificate the phone trusts. No domain name? [Tailscale](https://github.com/Gris-S/my-osm/blob/main/docker/README.md#https-without-a-domain-name-tailscale) is one free way to get one. It is optional: without it, the phone catches up when you are back home.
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
- `MY-OSM-0.1.0-alpha.145.apk` is the full app.
- `MY-OSM-0.1.0-alpha.145-no-music.apk` leaves out the music card and its notification-listener service, which we believe makes Play Protect block the app in some countries. **Not confirmed on an affected phone yet**: feedback is welcome in issue #1.
- Both have the same signature, so either one installs over the other and keeps your data.

## Upgrading
- **From 0.1.0-alpha.22 or later:** installs over it normally. Offline maps, saved places, history and settings are kept.
- **From 0.1.0-alpha.16 or earlier:** uninstall first, which **erases downloaded offline maps, saved places, history and settings.**

## Good to know
- **No API keys are bundled.** Optional free keys go in **Menu › API**.
- The interface is available in English and French.
- Android 7.0 (API 24) or later. Linking was tested on an Android emulator, and scanning the QR code with the camera of a Pixel 8. This is an alpha: things may break.

## Files
`MY-OSM-0.1.0-alpha.145.apk`
SHA-256 `72246c899d480080c9621187c9ef9b980506084efa2258791014a455b9e4a268`

`MY-OSM-0.1.0-alpha.145-no-music.apk`
SHA-256 `fd146e34c7a1014e7a36eb94aac799da10b56dd4ec483227538eec9739a9f4bd`
