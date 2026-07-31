// Translates a DateRangeFilter value ({preset, start_date, end_date}) into
// axios query params understood by the backend endpoints that only accept
// start_date / end_date (not `preset`). Backend `/dashboard` accepts preset
// natively — use this helper for the other endpoints.
export const resolveRangeParams = (filter) => {
  const params = {};
  if (filter?.start_date && filter?.end_date) {
    params.start_date = filter.start_date;
    params.end_date = filter.end_date;
    return params;
  }
  if (!filter?.preset || filter.preset === "all_time") return params;

  const days = { today: 0, "7d": 6, "30d": 29, "90d": 89 }[filter.preset];
  if (days === undefined) return params;

  const today = new Date();
  const toISO = (d) => d.toISOString().slice(0, 10);
  const start = new Date(today);
  start.setDate(today.getDate() - days);
  params.start_date = toISO(start);
  params.end_date = toISO(today);
  return params;
};
