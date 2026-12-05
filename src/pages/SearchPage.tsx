import { useMemo, useState } from "react";
import { Link, createSearchParams, useSearchParams } from "react-router-dom";
import type { Ride } from "../types";
import { RideCard } from "../components/RideCard";
import { Icon } from "../components/Icons";
import {
  addAlert,
  findAlert,
  liveDriverRating,
  dataVersion,
  removeAlert,
  routeIndices,
  searchRides,
  useStoreValue
} from "../lib/store";
import { haversineKm, segmentFare } from "../lib/geo";
import { localDateKey } from "../lib/time";
import { useTranslation } from "../i18n";

function EmptyRoadArt() {
  return (
    <svg className="empty-art" viewBox="0 0 240 96" aria-hidden="true">
      <path d="M0 60 Q60 44 120 54 T240 50 V96 H0Z" className="empty-art__field" />
      <path d="M0 78 H240" className="empty-art__road" />
      <path d="M6 78 H234" className="empty-art__lane" />
      <circle cx="196" cy="26" r="10" className="empty-art__sun" />
      <g transform="translate(40 50)" className="empty-art__pin">
        <path d="M10 0 C4.5 0 0 4.4 0 9.8 0 17 10 28 10 28 S20 17 20 9.8 C20 4.4 15.5 0 10 0Z" />
        <circle cx="10" cy="10" r="4" className="empty-art__pin-dot" />
      </g>
      <g transform="translate(176 52)" className="empty-art__pin empty-art__pin--end">
        <path d="M10 0 C4.5 0 0 4.4 0 9.8 0 17 10 28 10 28 S20 17 20 9.8 C20 4.4 15.5 0 10 0Z" />
        <circle cx="10" cy="10" r="4" className="empty-art__pin-dot" />
      </g>
      <path d="M62 70 Q120 40 178 70" className="empty-art__arc" />
    </svg>
  );
}

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const { language, t } = useTranslation();
  const locale = language === "bn" ? "bn-BD" : "en-GB";
  const fromDistrict = params.get("from") ?? undefined;
  const toDistrict = params.get("to") ?? undefined;
  const date = params.get("date") ?? undefined;
  const seats = Math.max(1, Number(params.get("seats")) || 1);
  // An exact area (e.g. Uttara) picked on the home screen: the match is by
  // district, but cards show how far each pickup is from it.
  const fromArea = params.get("fromArea") ?? undefined;
  const toArea = params.get("toArea") ?? undefined;
  const originLat = Number(params.get("fromLat"));
  const originLng = Number(params.get("fromLng"));
  const origin = fromArea && originLat && originLng ? { lat: originLat, lng: originLng } : null;

  // How far this ride's pickup (for the rider's stretch) is from their area.
  function pickupKm(ride: Ride): number | null {
    if (!origin) return null;
    const idx = routeIndices(ride, fromDistrict, toDistrict);
    const stops = [ride.from, ...(ride.stops ?? []), ride.to];
    const spot = stops[idx?.pickupIdx ?? 0];
    return Math.max(1, Math.round(haversineKm(origin, spot)));
  }

  const version = useStoreValue(dataVersion);
  const exact = useMemo(
    () => searchRides({ fromDistrict, toDistrict, date, seats }),
    // version: re-run when rides arrive from the server
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fromDistrict, toDistrict, date, seats, version]
  );
  // When the day has nothing, show the same corridor on other dates.
  const nearby = useMemo(
    () => (exact.length === 0 && date ? searchRides({ fromDistrict, toDistrict, seats }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exact, fromDistrict, toDistrict, date, seats]
  );
  // Nothing on the corridor at all: offer rides that at least leave from the
  // rider's pick-up area, so the screen is never a dead end.
  const leavingFrom = useMemo(
    () =>
      exact.length === 0 && nearby.length === 0 && fromDistrict && toDistrict
        ? searchRides({ fromDistrict, seats }).slice(0, 3)
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exact, nearby, fromDistrict, toDistrict, seats]
  );

  const base = exact.length > 0 ? exact : nearby;
  const [instantOnly, setInstantOnly] = useState(false);
  const [sort, setSort] = useState<"time" | "price" | "rating" | "near">(origin ? "near" : "time");
  const results = useMemo(() => {
    const filtered = instantOnly ? base.filter((r) => r.instantBook) : base;
    const sorted = [...filtered];
    if (sort === "price") sorted.sort((a, b) => a.pricePerSeat - b.pricePerSeat);
    if (sort === "rating") sorted.sort((a, b) => (liveDriverRating(b) ?? 0) - (liveDriverRating(a) ?? 0));
    if (sort === "near") sorted.sort((a, b) => (pickupKm(a) ?? 0) - (pickupKm(b) ?? 0));
    return sorted;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, instantOnly, sort, originLat, originLng]);

  const alertId = useStoreValue(() => findAlert(fromDistrict, toDistrict)?.id ?? null);
  const hasRoute = Boolean(fromDistrict || toDistrict);
  const nothingAtAll = base.length === 0;
  const filteredAway = !nothingAtAll && results.length === 0;

  const title = [fromArea ?? fromDistrict ?? t("anywhere"), toArea ?? toDistrict ?? t("anywhere")].join(" → ");
  const formatDay = (key: string) =>
    new Date(`${key}T12:00:00`).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
  const dateLabel = date ? formatDay(date) : null;

  const segmentQuery = createSearchParams({
    ...(fromDistrict ? { from: fromDistrict } : {}),
    ...(toDistrict ? { to: toDistrict } : {})
  }).toString();
  const requestQuery = createSearchParams({
    ...(fromDistrict ? { from: fromDistrict } : {}),
    ...(toDistrict ? { to: toDistrict } : {}),
    ...(date ? { date } : {}),
    seats: String(seats)
  }).toString();
  const editQuery = createSearchParams({
    ...(fromDistrict ? { from: fromDistrict } : {}),
    ...(toDistrict ? { to: toDistrict } : {}),
    ...(date ? { date } : {}),
    seats: String(seats)
  }).toString();

  function renderCard(ride: Ride) {
    const idx = routeIndices(ride, fromDistrict, toDistrict);
    const segment = idx ? { ...idx, farePerSeat: segmentFare(ride, idx.pickupIdx, idx.dropoffIdx) } : undefined;
    const km = pickupKm(ride);
    const hint =
      km !== null && fromArea
        ? t("kmFromArea", { km: km.toLocaleString(language === "bn" ? "bn-BD" : "en-GB"), area: fromArea })
        : undefined;
    return <RideCard key={ride.id} ride={ride} segment={segment} query={segmentQuery} hint={hint} />;
  }

  // Other-dates results read better grouped by day.
  const groups = useMemo(() => {
    if (exact.length > 0) return [{ key: date ?? "", rides: results }];
    const map = new Map<string, Ride[]>();
    for (const r of results) {
      const k = localDateKey(r.departure);
      map.set(k, [...(map.get(k) ?? []), r]);
    }
    return [...map.entries()].map(([key, rides]) => ({ key, rides }));
  }, [exact.length, results, date]);

  const alertButton = alertId ? (
    <button type="button" className="ghost-button ghost-button--good" aria-pressed="true" onClick={() => removeAlert(alertId)}>
      <Icon name="tick" size={16} /> {t("alertOn")}
    </button>
  ) : (
    <button type="button" className="primary-button" aria-pressed="false" onClick={() => addAlert(fromDistrict, toDistrict)}>
      <Icon name="bell" size={16} /> {t("alertMe")}
    </button>
  );

  return (
    <section className="page page--search">
      <div className="search-banner">
        <h1>{title}</h1>
        <div className="search-summary">
          <span className="search-summary__chip">
            <Icon name="calendar" size={14} /> {dateLabel ?? t("anyDate")}
          </span>
          <span className="search-summary__chip">
            <Icon name="seat" size={14} /> {t("seatsCount", { count: seats })}
          </span>
          <Link className="search-summary__edit" to={`/?${editQuery}`}>
            {t("changeSearch")}
          </Link>
        </div>
        <p className="search-banner__count" aria-live="polite">
          {exact.length > 0
            ? t("ridesFound", { count: exact.length })
            : nearby.length > 0
              ? t("nothingThatDay", { date: dateLabel ?? "" })
              : hasRoute
                ? t("noRidesOnRoute")
                : t("noRidesNow")}
        </p>
      </div>

      {!nothingAtAll && (
        <div className="filter-bar">
          <button
            type="button"
            className={`pill pill--toggle${instantOnly ? " pill--active" : ""}`}
            aria-pressed={instantOnly}
            onClick={() => setInstantOnly((v) => !v)}
          >
            <Icon name="bolt" size={14} />
            {t("instantOnly")}
          </button>
          <label className="filter-bar__sort">
            <span className="field__label">{t("sortBy")}</span>
            <select
              className="field__input"
              value={sort}
              onChange={(e) => setSort(e.target.value as "time" | "price" | "rating" | "near")}
            >
              {origin && <option value="near">{t("sortNearest")}</option>}
              <option value="time">{t("sortEarliest")}</option>
              <option value="price">{t("sortCheapest")}</option>
              <option value="rating">{t("sortTopRated")}</option>
            </select>
          </label>
        </div>
      )}

      <div className="results-grid">
        <div className="results-list">
          {exact.length === 0 && nearby.length > 0 && !filteredAway && (
            <div className="banner banner--info" role="status">
              <Icon name="calendar" />
              <span>{t("otherDatesNote")}</span>
            </div>
          )}

          {groups.map((g) => (
            <div key={g.key || "all"} className="stack">
              {exact.length === 0 && g.key && <h2 className="day-heading">{formatDay(g.key)}</h2>}
              {g.rides.map(renderCard)}
            </div>
          ))}

          {filteredAway && (
            <div className="empty-state empty-state--soft">
              <h2>{t("noInstantTitle")}</h2>
              <p>{t("noInstantBody", { count: base.length })}</p>
              <button type="button" className="primary-button" onClick={() => setInstantOnly(false)}>
                {t("showAllRides")}
              </button>
            </div>
          )}

          {nothingAtAll && hasRoute && (
            <div className="empty-state empty-state--rider">
              <EmptyRoadArt />
              <h2>{t("emptyRouteTitle", { route: title })}</h2>
              <p>{t("emptyRouteBody")}</p>
              <div className="empty-state__actions">
                {alertButton}
                {fromDistrict && toDistrict && (
                  <Link className="ghost-button" to={`/requests?${requestQuery}`}>
                    {t("postSeatRequest")}
                  </Link>
                )}
              </div>
              {date && (
                <button
                  type="button"
                  className="secondary-link"
                  onClick={() => {
                    const next = new URLSearchParams(params);
                    next.delete("date");
                    setParams(next);
                  }}
                >
                  {t("tryAnyDate")}
                </button>
              )}
            </div>
          )}

          {nothingAtAll && !hasRoute && (
            <div className="empty-state empty-state--rider">
              <EmptyRoadArt />
              <h2>{t("noRidesNow")}</h2>
              <p>{t("emptyAllBody")}</p>
              <Link className="primary-button" to="/requests">
                {t("postSeatRequest")}
              </Link>
            </div>
          )}

          {leavingFrom.length > 0 && (
            <div className="stack">
              <h2 className="day-heading">{t("otherRidesFrom", { from: fromDistrict ?? "" })}</h2>
              {leavingFrom.map((ride) => {
                // Keep the rider's own pickup when the ride only passes through it.
                const idx = routeIndices(ride, fromDistrict);
                const segment = idx ? { ...idx, farePerSeat: segmentFare(ride, idx.pickupIdx, idx.dropoffIdx) } : undefined;
                const query = createSearchParams({ from: fromDistrict ?? "" }).toString();
                return <RideCard key={ride.id} ride={ride} segment={segment} query={query} />;
              })}
            </div>
          )}

          {hasRoute && !nothingAtAll && (
            <div className="route-actions">
              <Icon name="bell" />
              <p>{t("alertPrompt")}</p>
              {alertId ? (
                <button type="button" className="ghost-button ghost-button--good" aria-pressed="true" onClick={() => removeAlert(alertId)}>
                  ✓ {t("alertOn")}
                </button>
              ) : (
                <button
                  type="button"
                  className="ghost-button"
                  aria-pressed="false"
                  onClick={() => addAlert(fromDistrict, toDistrict)}
                >
                  {t("alertMe")}
                </button>
              )}
              {fromDistrict && toDistrict && (
                <Link className="ghost-button" to={`/requests?${requestQuery}`}>
                  {t("postSeatRequest")}
                </Link>
              )}
            </div>
          )}

          {nothingAtAll && hasRoute && (
            <p className="hero__post-cta">
              {t("drivingThisWay")}{" "}
              <Link className="secondary-link" to="/post">
                {t("postRideLink")}
              </Link>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
