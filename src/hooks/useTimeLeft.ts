import { useTranslation } from "../i18n";

// "3h 20m" / "৩ ঘ. ২০ মি." until a deadline, for request countdowns.
export function useTimeLeft() {
  const { language } = useTranslation();
  return (iso?: string) => {
    if (!iso) return null;
    const mins = Math.max(0, Math.floor((Date.parse(iso) - Date.now()) / 60000));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (language === "bn") {
      const bn = (n: number) => n.toLocaleString("bn-BD");
      return h > 0 ? `${bn(h)} ঘ. ${bn(m)} মি.` : `${bn(m)} মি.`;
    }
    return h > 0 ? `${h}h ${m}m` : `${m} min`;
  };
}
