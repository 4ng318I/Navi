import { useState } from "react";
import { useI18n } from "../i18n";
import { checkForUpdate, dailyCheckEnabled, setDailyCheck, useHandlesUpdates, type AppUpdate } from "../services/appUpdate";

/** Sous le numéro de version, dans le menu : vérifier maintenant, ou une fois par jour. */
export function UpdateCheck() {
  const { t } = useI18n();
  const handles = useHandlesUpdates();
  const [state, setState] = useState<"idle" | "checking" | "latest" | "failed" | AppUpdate>("idle");
  const [daily, setDaily] = useState(dailyCheckEnabled);
  if (!handles) return null;

  const check = () => {
    setState("checking");
    checkForUpdate().then(
      (update) => setState(update ?? "latest"),
      () => setState("failed")
    );
  };

  return (
    <div className="app-update">
      {typeof state === "object" ? (
        <a href={state.url} target="_blank" rel="noreferrer">
          {t("update.available", { version: state.version })} {t("update.download")}
        </a>
      ) : (
        <button onClick={check} disabled={state === "checking"}>
          {t("update.check")}
        </button>
      )}
      {typeof state === "string" && state !== "idle" && <p role="status">{t(`update.${state}`)}</p>}
      <label>
        <input
          type="checkbox"
          checked={daily}
          onChange={(event) => {
            setDaily(event.target.checked);
            setDailyCheck(event.target.checked);
          }}
        />
        {t("update.daily")}
      </label>
    </div>
  );
}

/** « La version … est disponible », à l'ouverture. Même encart que la reprise de navigation. */
export function UpdatePrompt({ update, onDismiss }: { update: AppUpdate; onDismiss: () => void }) {
  const { t } = useI18n();
  const message = t("update.available", { version: update.version });
  return (
    <div className="nav-resume" role="dialog" aria-label={message}>
      <p>{message}</p>
      <div className="nav-resume-actions">
        <button className="nav-resume-no" onClick={onDismiss}>
          {t("update.later")}
        </button>
        <a className="nav-resume-yes" href={update.url} target="_blank" rel="noreferrer" onClick={onDismiss}>
          {t("update.download")}
        </a>
      </div>
    </div>
  );
}
