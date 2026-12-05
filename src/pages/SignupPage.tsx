import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { completeSignup, getProfile, normalizeBdPhone } from "../lib/store";
import { useTranslation } from "../i18n";

// Only same-app paths are allowed as the place to return to after sign-up.
function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

function newCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

// Name + phone, then a 6-digit SMS code. There is no SMS gateway yet, so the
// code is shown on screen ("demo mode"); swapping in Supabase phone auth or an
// SSL Wireless/Twilio sender only changes sendCode() and the check below.
export function SignupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const forBooking = next.startsWith("/ride/");
  const profile = getProfile();

  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [step, setStep] = useState<"details" | "code">("details");
  const [sentCode, setSentCode] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  function sendCode(event?: React.FormEvent) {
    event?.preventDefault();
    setError(null);
    if (!name.trim()) return setError(t("signupNeedName"));
    if (!normalizeBdPhone(phone)) return setError(t("signupBadPhone"));
    setSentCode(newCode());
    setCode("");
    setStep("code");
  }

  function verify(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (code.trim() !== sentCode) return setError(t("signupBadCode"));
    const saved = completeSignup(name, phone);
    const sep = next.includes("?") ? "&" : "?";
    navigate(`${next}${sep}welcome=${encodeURIComponent(saved.name.split(" ")[0])}`, { replace: true });
  }

  return (
    <section className="page page--narrow">
      <div className="search-banner">
        <h1>{step === "details" ? t("signupTitle") : t("signupCodeTitle")}</h1>
        <p>
          {step === "details"
            ? forBooking
              ? `${t("signupBookingLead")} ${t("signupLead")}`
              : t("signupLead")
            : t("signupCodeSent", { phone: normalizeBdPhone(phone) ?? phone })}
        </p>
      </div>

      {step === "details" ? (
        <form className="detail-panel signup-form" onSubmit={sendCode} noValidate>
          <div className="field">
            <label className="field__label" htmlFor="signup-name">
              {t("signupName")}
            </label>
            <input
              id="signup-name"
              className="field__input"
              autoComplete="name"
              value={name}
              placeholder={t("signupNamePh")}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="signup-phone">
              {t("signupPhone")}
            </label>
            <input
              id="signup-phone"
              className="field__input"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              placeholder="01XXXXXXXXX"
              onChange={(e) => setPhone(e.target.value)}
            />
            <span className="field__hint">{t("phonePrivateHint")}</span>
          </div>
          {error && <p className="form-error">{error}</p>}
          <button className="cta-button cta-button--full" type="submit">
            {t("signupSendCode")}
          </button>
          <p className="detail-note">{t("signupTerms")}</p>
        </form>
      ) : (
        <form className="detail-panel signup-form" onSubmit={verify} noValidate>
          <div className="banner banner--info" role="status">
            {t("signupDemoCode", { code: sentCode })}
          </div>
          <div className="field">
            <label className="field__label" htmlFor="signup-code">
              {t("signupCode")}
            </label>
            <input
              id="signup-code"
              className="field__input field__input--code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              placeholder="••••••"
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            />
          </div>
          {error && <p className="form-error">{error}</p>}
          <button className="cta-button cta-button--full" type="submit">
            {t("signupVerify")}
          </button>
          <div className="signup-form__links">
            <button type="button" className="secondary-link" onClick={() => setStep("details")}>
              {t("signupChangeNumber")}
            </button>
            <button type="button" className="secondary-link" onClick={() => sendCode()}>
              {t("signupResend")}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
