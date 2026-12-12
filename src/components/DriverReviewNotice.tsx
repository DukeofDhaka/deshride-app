import { driverStatus, useStoreValue } from "../lib/store";
import { useTranslation } from "../i18n";
import { Icon } from "./Icons";

// Tells a driver their rides are hidden from riders until DeshRide has
// checked their NID and plate (shared mode only; see migration 0008).
export function DriverReviewNotice({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const status = useStoreValue(driverStatus);
  if (status !== "pending") return null;
  if (compact) {
    return (
      <span className="chip chip--wait">
        <Icon name="clock" size={12} /> {t("reviewPendingChip")}
      </span>
    );
  }
  return (
    <div className="banner banner--info" role="status">
      <Icon name="clock" size={18} />
      <span>
        <strong>{t("reviewPendingTitle")}</strong> {t("reviewPendingBody")}
      </span>
    </div>
  );
}
