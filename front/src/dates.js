// Dates affichées au comptoir, toujours à l'heure de Paris.

const FUSEAU = "Europe/Paris";

/** "2026-12-08" -> "08/12/2026" (date seule : pas de conversion de fuseau). */
export function formaterDate(iso) {
  const [a, m, j] = String(iso).slice(0, 10).split("-");
  return `${j}/${m}/${a}`;
}

/** "2026-12-09T10:42:00+01:00" -> { date: "09/12/2026", heure: "10", minute: "42" } */
export function partiesDateHeure(iso) {
  const parties = Object.fromEntries(
    new Intl.DateTimeFormat("fr-FR", {
      timeZone: FUSEAU,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parties.day}/${parties.month}/${parties.year}`, heure: parties.hour, minute: parties.minute };
}

/** Date du jour à Paris, au format "AAAA-MM-JJ" (comparable aux dates du contrat). */
export function dateDuJour(maintenant = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU }).format(maintenant);
}
