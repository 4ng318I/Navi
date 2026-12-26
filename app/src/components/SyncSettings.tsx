import { useEffect, useState } from "react";
import { useI18n } from "../i18n";
import {
  failureOf,
  linkDevice,
  newPairingCode,
  removeDevice,
  serverAddress,
  syncDevices,
  syncNow,
  syncStatus,
  useSync,
  type SyncDevice,
  type SyncError,
} from "../services/sync";

// ---------------------------------------------------------------------------
// « Synchronisation », dans les paramètres (`services/sync.ts`).
//
// La version Docker parle à son propre serveur ; l'application Android demande
// son adresse. Un code, affiché sur un appareil déjà lié, en fait entrer un
// autre : l'afficher, c'est donner son accord.
// ---------------------------------------------------------------------------

export function SyncSettings() {
  const { t } = useI18n();
  const { url } = useSync();
  if (__TARGET__ === "web") return null;
  return (
    <div className="settings-field">
      <span className="settings-field-label">{t("sync.title")}</span>
      {url === null ? <LinkForm /> : <Linked url={url || window.location.origin} />}
    </div>
  );
}

function LinkForm() {
  const { t } = useI18n();
  const { error: lastError } = useSync();
  const docker = __TARGET__ === "docker";
  const [server, setServer] = useState<"off" | "new" | "ready" | null>(docker ? null : "ready");
  const [address, setAddress] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<SyncError | "address" | null>(lastError);

  useEffect(() => {
    if (docker) syncStatus("").then(setServer, (reason: unknown) => setError(failureOf(reason)));
  }, [docker]);

  const link = async (withCode: string | null) => {
    const url = docker ? "" : serverAddress(address);
    if (url === null) return setError("address");
    setBusy(true);
    setError(null);
    try {
      await linkDevice(url, withCode);
    } catch (reason) {
      setError(failureOf(reason));
      setBusy(false);
    }
  };

  return (
    <>
      <p className="settings-hint">{t(server === "off" ? "sync.off" : server === "new" ? "sync.new" : docker ? "sync.join" : "sync.joinApp")}</p>
      {server === "new" && (
        <button className="nav-settings-button" onClick={() => void link(null)} disabled={busy}>
          {t("sync.start")}
        </button>
      )}
      {server === "ready" && (
        <form
          className="sync-form"
          onSubmit={(event) => {
            event.preventDefault();
            void link(code);
          }}
        >
          {!docker && (
            <input
              className="homework-input"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="https://…"
              aria-label={t("sync.address")}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
            />
          )}
          <input
            className="homework-input"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder={t("sync.code")}
            aria-label={t("sync.code")}
            autoCapitalize="characters"
            autoComplete="off"
          />
          <button className="nav-settings-button" disabled={busy || !code.trim()}>
            {t("sync.link")}
          </button>
        </form>
      )}
      {error && (
        <p className="settings-hint" role="alert">
          {t(`sync.error.${error}`)}
        </p>
      )}
    </>
  );
}

function Linked({ url }: { url: string }) {
  const { t, locale } = useI18n();
  const { busy, error, lastSync } = useSync();
  const [code, setCode] = useState<string | null>(null);
  const [devices, setDevices] = useState<SyncDevice[] | null>(null);
  const [failure, setFailure] = useState<SyncError | null>(null);
  const attempt = (action: Promise<unknown>) => action.then(() => setFailure(null), (reason: unknown) => setFailure(failureOf(reason)));

  // Relue après chaque passage : un appareil qui vient d'entrer paraît.
  useEffect(() => {
    syncDevices().then(setDevices, () => {});
  }, [lastSync]);

  const shown = failure ?? error;
  return (
    <>
      <p className="settings-hint" role="status">
        {busy
          ? t("sync.busy")
          : lastSync
            ? t("sync.last", { server: new URL(url).host, date: new Date(lastSync).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" }) })
            : t("sync.never", { server: new URL(url).host })}
      </p>
      {shown && (
        <p className="settings-hint" role="alert">
          {t(`sync.error.${shown}`)}
        </p>
      )}
      <div className="homework-actions sync-actions">
        <button onClick={() => void syncNow()} disabled={busy}>
          {t("sync.now")}
        </button>
        <button onClick={() => void attempt(newPairingCode().then(setCode))}>{t("sync.add")}</button>
      </div>
      {code && (
        <div className="sync-code">
          <p>{t("sync.add.how")}</p>
          <strong>{url}</strong>
          <strong className="sync-code-value">{`${code.slice(0, 4)}-${code.slice(4)}`}</strong>
          <p>{t(url.startsWith("https:") ? "sync.add.expires" : "sync.add.http")}</p>
        </div>
      )}
      {devices?.map((device) => (
        <div className="homework-row" key={device.id}>
          <div className="homework-text">
            <span className="homework-name">{device.name}</span>
            <span className="homework-address">
              {device.me ? t("sync.me") : t("sync.since", { date: new Date(device.added).toLocaleDateString(locale) })}
            </span>
          </div>
          <div className="homework-actions">
            <button onClick={() => void attempt(removeDevice(device).then(() => setDevices((all) => all?.filter(({ id }) => id !== device.id) ?? null)))}>
              {t(device.me ? "sync.unlink" : "sync.remove")}
            </button>
          </div>
        </div>
      ))}
      <p className="settings-hint">{t("sync.hint")}</p>
    </>
  );
}
