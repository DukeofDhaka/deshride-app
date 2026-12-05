import { useState } from "react";
import { ACCOUNT_DELETE_NOT_CONNECTED, deleteMyAccount } from "../lib/store";
import { useTranslation } from "../i18n";

// Google Play requires in-app account deletion for apps with sign-up.
// Two taps on purpose: the first explains what happens, the second deletes.
export function DeleteAccount() {
  const { t } = useTranslation();
  const [step, setStep] = useState<"idle" | "confirm" | "working">("idle");
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setStep("working");
    setError(null);
    try {
      await deleteMyAccount();
      window.location.replace(import.meta.env.BASE_URL);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message === ACCOUNT_DELETE_NOT_CONNECTED ? t("deleteAccountNotConnected") : message);
      setStep("confirm");
    }
  }

  return (
    <div className="detail-panel">
      <h2>{t("deleteAccountTitle")}</h2>
      {step === "idle" ? (
        <>
          <p className="detail-note">{t("deleteAccountIntro")}</p>
          <button type="button" className="ghost-button ghost-button--danger" onClick={() => setStep("confirm")}>
            {t("deleteAccountButton")}
          </button>
        </>
      ) : (
        <>
          <p className="detail-note" role="alert">{t("deleteAccountConfirmText")}</p>
          {error && <p className="form-error">{t("errorPrefix")} {error}</p>}
          <div className="rule-grid">
            <button
              type="button"
              className="ghost-button ghost-button--danger"
              disabled={step === "working"}
              onClick={confirm}
            >
              {step === "working" ? t("deleteAccountWorking") : t("deleteAccountConfirm")}
            </button>
            <button type="button" className="ghost-button" disabled={step === "working"} onClick={() => setStep("idle")}>
              {t("deleteAccountKeep")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
