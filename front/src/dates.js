// Formatage des dates, toujours à l'heure de Paris (le poste du comptoir).
const FUSEAU = "Europe/Paris";

/** "2026-12-08" -> "08/12/2026" (date calendaire : pas de conversion de fuseau). */
export function dateFr(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

const partiesParis = (instant) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("fr-FR", {
      timeZone: FUSEAU,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(instant))
      .map((p) => [p.type, p.value]),
  );

/** "2026-12-09T10:42:00+01:00" -> { date: "09/12/2026", heure: "10", minute: "42" } */
export function dateHeureFr(instant) {
  const p = partiesParis(instant);
  return { date: `${p.day}/${p.month}/${p.year}`, heure: p.hour, minute: p.minute };
}

/** Date du jour à Paris au format ISO "AAAA-MM-JJ" (comparable en chaîne). */
export function aujourdhuiIso(maintenant = new Date()) {
  const p = partiesParis(maintenant);
  return `${p.year}-${p.month}-${p.day}`;
}
