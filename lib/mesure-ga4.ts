/**
 * Google Analytics 4, sans dépendance.
 *
 * GA4 se charge sans bannière de consentement, par décision d'Eric du
 * 5 décembre 2026 (même choix que pour Clarity sur pre-etat-date.ai le
 * 9 juin 2026). Le script gtag est inséré en async après l'hydratation : il
 * ne bloque ni le rendu ni l'interactivité.
 *
 * Ce que GA4 reçoit est filtré ici : une page vue par route, une adresse sans
 * chaîne de requête hors `utm_*`, un référent réduit à son origine externe.
 * Les pages exclues n'envoient rien.
 *
 * Aucun module ici ne touche `window` ou `document` au chargement : tout passe
 * par des fonctions appelées depuis un effet, donc compatible avec le rendu
 * serveur et le pré-rendu.
 */

type Gtag = (...args: unknown[]) => void;
type FenetreMesure = Window & { dataLayer?: unknown[]; gtag?: Gtag };

function fenetre(): FenetreMesure | null {
  return typeof window === "undefined" ? null : (window as FenetreMesure);
}

/** Le `gtag` standard : il empile dans `dataLayer`, que gtag.js lit à son arrivée. */
function gtag(...args: unknown[]): void {
  const w = fenetre();
  if (!w) return;
  if (!w.gtag) {
    w.dataLayer = w.dataLayer || [];
    // gtag.js attend l'objet `arguments`, pas un tableau.
    w.gtag = function () {
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments);
    };
  }
  w.gtag(...args);
}

/**
 * Le référent réduit à son origine (le moteur, le site d'où vient le lien),
 * vide s'il vient du site lui-même : un référent complet peut porter un jeton.
 */
function referentPropre(): string {
  try {
    const origine = new URL(document.referrer).origin;
    return origine === window.location.origin ? "" : `${origine}/`;
  } catch {
    return "";
  }
}

let chargePour: string | null = null;

/**
 * Insère gtag.js en async, une fois.
 *
 * `send_page_view: false`, posé par `set` AVANT `config` : vérifié le
 * 05/12/2026, posé dans `config` seulement, gtag envoyait quand même une page
 * vue automatique avec l'adresse brute (chaîne de requête comprise) et le
 * référent brut. Ainsi posé, plus aucune page vue automatique, ni au
 * chargement ni sur `history.pushState` : chaque page vue part de
 * `envoyerPageVue`, avec une adresse nettoyée.
 */
export function chargerGa4(idMesure: string, adressePropre: string | null): void {
  const w = fenetre();
  if (!w || chargePour === idMesure) return;
  chargePour = idMesure;
  const page_location = adressePropre ?? `${w.location.origin}/page-exclue`;
  gtag("set", { send_page_view: false, page_location, page_referrer: referentPropre() });
  gtag("js", new Date());
  gtag("config", idMesure, { send_page_view: false, page_location });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(idMesure)}`;
  document.head.appendChild(script);
}

/**
 * Une page vue. `adresse` est déjà nettoyée (sans jeton, sans donnée
 * personnelle) ; `null` veut dire « page exclue » : rien ne part, et les
 * événements automatiques qui suivraient ne portent plus l'adresse réelle.
 */
export function envoyerPageVue(adresse: string | null, titre?: string): void {
  const w = fenetre();
  if (!w || !chargePour) return;
  if (adresse === null) {
    gtag("set", { page_location: `${w.location.origin}/page-exclue`, page_title: "Page exclue" });
    return;
  }
  const page_title = titre ?? document.title;
  gtag("set", { page_location: adresse, page_title });
  gtag("event", "page_view", { page_location: adresse, page_title });
}

/** Ne garde de la chaîne de requête que les marques de campagne `utm_*`. */
export function garderUtm(adresse: URL): string {
  const campagne = new URLSearchParams();
  for (const [cle, valeur] of adresse.searchParams) {
    if (cle.startsWith("utm_")) campagne.append(cle, valeur);
  }
  const requete = campagne.toString();
  return `${adresse.origin}${adresse.pathname}${requete ? `?${requete}` : ""}`;
}
