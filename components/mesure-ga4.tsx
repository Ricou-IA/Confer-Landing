"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { chargerGa4, envoyerPageVue, garderUtm } from "@/lib/mesure-ga4";

const ID_MESURE = "G-39QP2ZVF1C";

/** L'adresse telle que GA4 la reçoit, ou `null` pour une page exclue. */
function adresseMesurable(href: string): string | null {
  // Site vitrine sans page privée : seule la chaîne de requête est retirée,
  // hors marques de campagne `utm_*`. Aucun contenu de formulaire ne part.
  try {
    return garderUtm(new URL(href));
  } catch {
    return null;
  }
}

/**
 * Charge GA4 au premier rendu côté client puis envoie une page vue à chaque
 * changement de route App Router. Isolé sous `Suspense` : `useSearchParams`
 * ne doit pas faire basculer les pages statiques en rendu client.
 */
function SuiviPages() {
  const chemin = usePathname();
  const requete = useSearchParams();
  useEffect(() => {
    // Dans un cadre, la page s'affiche chez quelqu'un d'autre (widget,
    // simulateur embarqué) : pas de mesure.
    if (window.self !== window.top) return;
    const adresse = adresseMesurable(window.location.href);
    chargerGa4(ID_MESURE, adresse);
    envoyerPageVue(adresse);
  }, [chemin, requete]);
  return null;
}

/**
 * Google Analytics 4 (G-39QP2ZVF1C), sans bannière de consentement (décision du
 * 5 décembre 2026). Ne rend rien : ni HTML, ni décalage de mise en page.
 */
export function MesureGa4() {
  return (
    <Suspense fallback={null}>
      <SuiviPages />
    </Suspense>
  );
}
