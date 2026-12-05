import { useState } from "react";
import { useTranslation } from "../i18n";

export function StarPicker({
  onRate,
  size = "md",
  value = 0
}: {
  onRate: (stars: number) => void;
  size?: "md" | "lg";
  value?: number;
}) {
  const [hover, setHover] = useState(0);
  const { t } = useTranslation();
  const lit = hover || value;
  return (
    <span className={`stars${size === "lg" ? " stars--lg" : ""}`} role="radiogroup" aria-label={t("ratingLabel")}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          className={`stars__btn${lit >= n ? " stars__btn--lit" : ""}`}
          onMouseEnter={() => setHover(n)}
          onMouseLeave={() => setHover(0)}
          onFocus={() => setHover(n)}
          onBlur={() => setHover(0)}
          onClick={() => onRate(n)}
          aria-label={t("starsLabel", { n })}
        >
          ★
        </button>
      ))}
    </span>
  );
}
