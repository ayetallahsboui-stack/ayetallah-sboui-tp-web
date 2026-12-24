/* =====================================================================
   Convertisseur d'unités & de devises — Script principal (v2, JS pur)
   Fonctionnalités :
     1. 12 catégories : longueur, masse, température, devises, volume,
        surface, vitesse, temps, données, énergie, pression et angle
     2. 22 devises réelles (ISO 4217) avec récupération automatique des
        taux en direct (open.er-api.com, sans clé API), cache 1 heure et
        bascule automatique vers les taux indicatifs hors ligne
     3. Conversion instantanée, inversion des unités, copie du résultat
     4. Validation complète (vide, non numérique, négatif, zéro absolu)
     5. Arrondi lisible adapté + historique localStorage (8 entrées max)
   ===================================================================== */

"use strict";

/* ---------------- CONFIGURATION & DONNÉES ---------------- */

const URL_API_DEVISES = "https://open.er-api.com/v6/latest/EUR";
const CLE_HISTORIQUE = "convertisseurHistorique";
const CLE_CACHE_DEVISES = "convertisseurTauxDevises";
const DUREE_CACHE_MS = 60 * 60 * 1000; // 1 heure
const DELAI_MAX_API_MS = 6000;
const MAX_HISTORIQUE = 8;

// Taux de secours hors ligne (base : 1 EUR).
// Ce sont des valeurs de référence indicatives utilisées uniquement si
// la récupération en direct échoue ou sans connexion Internet.
const TAUX_PAR_DEFAUT = {
  EUR: { nom: "Euro (EUR — €)", symbole: "EUR", taux: 1, decimales: 2 },
  TND: { nom: "Dinar tunisien (TND — DT)", symbole: "TND", taux: 3.35, decimales: 3 },
  USD: { nom: "Dollar américain (USD — $)", symbole: "USD", taux: 1.08, decimales: 2 },
  GBP: { nom: "Livre sterling (GBP — £)", symbole: "GBP", taux: 0.85, decimales: 2 },
  CHF: { nom: "Franc suisse (CHF)", symbole: "CHF", taux: 0.94, decimales: 2 },
  CAD: { nom: "Dollar canadien (CAD — CA$)", symbole: "CAD", taux: 1.48, decimales: 2 },
  JPY: { nom: "Yen japonais (JPY — ¥)", symbole: "JPY", taux: 163, decimales: 0 },
  MAD: { nom: "Dirham marocain (MAD — DH)", symbole: "MAD", taux: 10.75, decimales: 2 },
  DZD: { nom: "Dinar algérien (DZD — DA)", symbole: "DZD", taux: 145, decimales: 2 },
  LYD: { nom: "Dinar libyen (LYD — LD)", symbole: "LYD", taux: 5.25, decimales: 3 },
  SAR: { nom: "Riyal saoudien (SAR)", symbole: "SAR", taux: 4.05, decimales: 2 },
  AED: { nom: "Dirham émirati (AED)", symbole: "AED", taux: 3.9663, decimales: 2 },
  QAR: { nom: "Riyal qatari (QAR)", symbole: "QAR", taux: 3.9312, decimales: 2 },
  KWD: { nom: "Dinar koweïtien (KWD)", symbole: "KWD", taux: 0.33, decimales: 3 },
  BHD: { nom: "Dinar bahreïni (BHD)", symbole: "BHD", taux: 0.4061, decimales: 3 },
  OMR: { nom: "Rial omanais (OMR)", symbole: "OMR", taux: 0.4153, decimales: 3 },
  EGP: { nom: "Livre égyptienne (EGP)", symbole: "EGP", taux: 52.5, decimales: 2 },
  TRY: { nom: "Livre turque (TRY — ₺)", symbole: "TRY", taux: 37.5, decimales: 2 },
  CNY: { nom: "Yuan chinois (CNY — ¥)", symbole: "CNY", taux: 7.80, decimales: 2 },
  AUD: { nom: "Dollar australien (AUD — A$)", symbole: "AUD", taux: 1.65, decimales: 2 },
  INR: { nom: "Roupie indienne (INR — ₹)", symbole: "INR", taux: 91, decimales: 2 },
  BRL: { nom: "Réal brésilien (BRL — R$)", symbole: "BRL", taux: 6.2, decimales: 2 }
};

// Copie active des devises (les taux sont mis à jour par l'API ou le cache)
const TAUX_DEVISES = {};
Object.entries(TAUX_PAR_DEFAUT).forEach(([code, info]) => {
  TAUX_DEVISES[code] = { ...info };
});

// Pour chaque catégorie linéaire, "facteur" convertit l'unité vers l'unité de base :
// Longueur (m), Masse (kg), Volume (L), Surface (m²), Vitesse (m/s),
// Temps (s), Données (octet), Énergie (J), Pression (Pa), Angle (rad).
const CATEGORIES = {
  longueur: {
    libelle: "Longueur",
    uniteDepartDefaut: "m",
    uniteArriveeDefaut: "cm",
    autoriseNegatif: false,
    unites: {
      nm: { nom: "Nanomètre (nm)", symbole: "nm", facteur: 1e-9 },
      um: { nom: "Micromètre (µm)", symbole: "µm", facteur: 1e-6 },
      mm: { nom: "Millimètre (mm)", symbole: "mm", facteur: 0.001 },
      cm: { nom: "Centimètre (cm)", symbole: "cm", facteur: 0.01 },
      dm: { nom: "Décimètre (dm)", symbole: "dm", facteur: 0.1 },
      m: { nom: "Mètre (m)", symbole: "m", facteur: 1 },
      km: { nom: "Kilomètre (km)", symbole: "km", facteur: 1000 },
      in: { nom: "Pouce (in)", symbole: "in", facteur: 0.0254 },
      ft: { nom: "Pied (ft)", symbole: "ft", facteur: 0.3048 },
      yd: { nom: "Yard (yd)", symbole: "yd", facteur: 0.9144 },
      mi: { nom: "Mile (mi)", symbole: "mi", facteur: 1609.344 },
      nmi: { nom: "Mille marin (nmi)", symbole: "nmi", facteur: 1852 }
    }
  },
  masse: {
    libelle: "Masse",
    uniteDepartDefaut: "kg",
    uniteArriveeDefaut: "g",
    autoriseNegatif: false,
    unites: {
      ug: { nom: "Microgramme (µg)", symbole: "µg", facteur: 1e-9 },
      mg: { nom: "Milligramme (mg)", symbole: "mg", facteur: 1e-6 },
      g: { nom: "Gramme (g)", symbole: "g", facteur: 0.001 },
      kg: { nom: "Kilogramme (kg)", symbole: "kg", facteur: 1 },
      q: { nom: "Quintal (q)", symbole: "q", facteur: 100 },
      t: { nom: "Tonne (t)", symbole: "t", facteur: 1000 },
      ct: { nom: "Carat (ct)", symbole: "ct", facteur: 0.0002 },
      oz: { nom: "Once (oz)", symbole: "oz", facteur: 0.028349523125 },
      lb: { nom: "Livre (lb)", symbole: "lb", facteur: 0.45359237 },
      st: { nom: "Stone (st)", symbole: "st", facteur: 6.35029318 }
    }
  },
  temperature: {
    libelle: "Température",
    uniteDepartDefaut: "C",
    uniteArriveeDefaut: "F",
    autoriseNegatif: true,
    unites: {
      C: { nom: "Celsius (°C)", symbole: "°C" },
      F: { nom: "Fahrenheit (°F)", symbole: "°F" },
      K: { nom: "Kelvin (K)", symbole: "K" },
      R: { nom: "Rankine (°R)", symbole: "°R" }
    }
  },
  devises: {
    libelle: "Devises",
    uniteDepartDefaut: "EUR",
    uniteArriveeDefaut: "TND",
    autoriseNegatif: false,
    unites: TAUX_DEVISES
  },
  volume: {
    libelle: "Volume",
    uniteDepartDefaut: "L",
    uniteArriveeDefaut: "mL",
    autoriseNegatif: false,
    unites: {
      mL: { nom: "Millilitre (mL)", symbole: "mL", facteur: 0.001 },
      cL: { nom: "Centilitre (cL)", symbole: "cL", facteur: 0.01 },
      dL: { nom: "Décilitre (dL)", symbole: "dL", facteur: 0.1 },
      L: { nom: "Litre (L)", symbole: "L", facteur: 1 },
      cm3: { nom: "Centimètre cube (cm³)", symbole: "cm³", facteur: 0.001 },
      m3: { nom: "Mètre cube (m³)", symbole: "m³", facteur: 1000 },
      cac: { nom: "Cuillère à café (5 mL)", symbole: "c. à c.", facteur: 0.005 },
      cas: { nom: "Cuillère à soupe (15 mL)", symbole: "c. à s.", facteur: 0.015 },
      floz: { nom: "Once liquide US (fl oz)", symbole: "fl oz", facteur: 0.0295735295625 },
      pt: { nom: "Pinte US (pt)", symbole: "pt", facteur: 0.473176473 },
      galUS: { nom: "Gallon US (gal US)", symbole: "gal US", facteur: 3.785411784 },
      galUK: { nom: "Gallon impérial (gal UK)", symbole: "gal UK", facteur: 4.54609 }
    }
  },
  surface: {
    libelle: "Surface",
    uniteDepartDefaut: "m2",
    uniteArriveeDefaut: "ha",
    autoriseNegatif: false,
    unites: {
      mm2: { nom: "Millimètre carré (mm²)", symbole: "mm²", facteur: 1e-6 },
      cm2: { nom: "Centimètre carré (cm²)", symbole: "cm²", facteur: 1e-4 },
      m2: { nom: "Mètre carré (m²)", symbole: "m²", facteur: 1 },
      a: { nom: "Are (a)", symbole: "a", facteur: 100 },
      ha: { nom: "Hectare (ha)", symbole: "ha", facteur: 10000 },
      km2: { nom: "Kilomètre carré (km²)", symbole: "km²", facteur: 1e6 },
      ft2: { nom: "Pied carré (ft²)", symbole: "ft²", facteur: 0.09290304 },
      yd2: { nom: "Yard carré (yd²)", symbole: "yd²", facteur: 0.83612736 },
      ac: { nom: "Acre (ac)", symbole: "ac", facteur: 4046.8564224 }
    }
  },
  vitesse: {
    libelle: "Vitesse",
    uniteDepartDefaut: "kmh",
    uniteArriveeDefaut: "mph",
    autoriseNegatif: false,
    unites: {
      ms: { nom: "Mètre par seconde (m/s)", symbole: "m/s", facteur: 1 },
      kmh: { nom: "Kilomètre par heure (km/h)", symbole: "km/h", facteur: 1 / 3.6 },
      mph: { nom: "Mile par heure (mph)", symbole: "mph", facteur: 0.44704 },
      kn: { nom: "Nœud marin (kn)", symbole: "kn", facteur: 1852 / 3600 },
      fts: { nom: "Pied par seconde (ft/s)", symbole: "ft/s", facteur: 0.3048 },
      mach: { nom: "Mach (air, 15 °C)", symbole: "Mach", facteur: 340.29 }
    }
  },
  temps: {
    libelle: "Temps",
    uniteDepartDefaut: "h",
    uniteArriveeDefaut: "min",
    autoriseNegatif: false,
    unites: {
      ms: { nom: "Milliseconde (ms)", symbole: "ms", facteur: 0.001 },
      s: { nom: "Seconde (s)", symbole: "s", facteur: 1 },
      min: { nom: "Minute (min)", symbole: "min", facteur: 60 },
      h: { nom: "Heure (h)", symbole: "h", facteur: 3600 },
      j: { nom: "Jour (j)", symbole: "j", facteur: 86400 },
      sem: { nom: "Semaine (sem.)", symbole: "sem.", facteur: 604800 },
      mois: { nom: "Mois (moy. 30 j)", symbole: "mois", facteur: 2592000 },
      an: { nom: "Année (365 j)", symbole: "an", facteur: 31536000 },
      dec: { nom: "Décennie (3 650 j)", symbole: "déc.", facteur: 315360000 }
    }
  },
  donnees: {
    libelle: "Données",
    uniteDepartDefaut: "Go",
    uniteArriveeDefaut: "Mo",
    autoriseNegatif: false,
    unites: {
      bit: { nom: "Bit (b)", symbole: "b", facteur: 0.125 },
      o: { nom: "Octet (o)", symbole: "o", facteur: 1 },
      Ko: { nom: "Kilooctet SI (1 000 o)", symbole: "Ko", facteur: 1e3 },
      Mo: { nom: "Mégaoctet SI (1 000² o)", symbole: "Mo", facteur: 1e6 },
      Go: { nom: "Gigaoctet SI (1 000³ o)", symbole: "Go", facteur: 1e9 },
      To: { nom: "Téraoctet SI (1 000⁴ o)", symbole: "To", facteur: 1e12 },
      Kio: { nom: "Kibioctet IEC (1 024 o)", symbole: "Kio", facteur: 1024 },
      Mio: { nom: "Mébioctet IEC (1 024² o)", symbole: "Mio", facteur: 1048576 },
      Gio: { nom: "Gibioctet IEC (1 024³ o)", symbole: "Gio", facteur: 1073741824 },
      Tio: { nom: "Tébioctet IEC (1 024⁴ o)", symbole: "Tio", facteur: 1099511627776 }
    }
  },
  energie: {
    libelle: "Énergie",
    uniteDepartDefaut: "kcal",
    uniteArriveeDefaut: "kJ",
    autoriseNegatif: false,
    unites: {
      J: { nom: "Joule (J)", symbole: "J", facteur: 1 },
      kJ: { nom: "Kilojoule (kJ)", symbole: "kJ", facteur: 1000 },
      MJ: { nom: "Mégajoule (MJ)", symbole: "MJ", facteur: 1e6 },
      cal: { nom: "Calorie thermochim. (cal)", symbole: "cal", facteur: 4.184 },
      kcal: { nom: "Kilocalorie (kcal)", symbole: "kcal", facteur: 4184 },
      Wh: { nom: "Wattheure (Wh)", symbole: "Wh", facteur: 3600 },
      kWh: { nom: "Kilowattheure (kWh)", symbole: "kWh", facteur: 3.6e6 },
      BTU: { nom: "BTU international (BTU)", symbole: "BTU", facteur: 1055.05585262 },
      eV: { nom: "Électronvolt (eV)", symbole: "eV", facteur: 1.602176634e-19 }
    }
  },
  pression: {
    libelle: "Pression",
    uniteDepartDefaut: "bar",
    uniteArriveeDefaut: "psi",
    autoriseNegatif: false,
    unites: {
      Pa: { nom: "Pascal (Pa)", symbole: "Pa", facteur: 1 },
      hPa: { nom: "Hectopascal (hPa)", symbole: "hPa", facteur: 100 },
      kPa: { nom: "Kilopascal (kPa)", symbole: "kPa", facteur: 1000 },
      MPa: { nom: "Mégapascal (MPa)", symbole: "MPa", facteur: 1e6 },
      mbar: { nom: "Millibar (mbar)", symbole: "mbar", facteur: 100 },
      bar: { nom: "Bar (bar)", symbole: "bar", facteur: 100000 },
      atm: { nom: "Atmosphère (atm)", symbole: "atm", facteur: 101325 },
      psi: { nom: "Livre par po² (psi)", symbole: "psi", facteur: 6894.757293168 },
      mmHg: { nom: "Millimètre de mercure (mmHg)", symbole: "mmHg", facteur: 101325 / 760 }
    }
  },
  angle: {
    libelle: "Angle",
    uniteDepartDefaut: "deg",
    uniteArriveeDefaut: "rad",
    autoriseNegatif: true,
    unites: {
      deg: { nom: "Degré (°)", symbole: "°", facteur: Math.PI / 180 },
      rad: { nom: "Radian (rad)", symbole: "rad", facteur: 1 },
      grad: { nom: "Grade (gon)", symbole: "gon", facteur: Math.PI / 200 },
      arcmin: { nom: "Minute d’arc (′)", symbole: "′", facteur: Math.PI / 10800 },
      arcsec: { nom: "Seconde d’arc (″)", symbole: "″", facteur: Math.PI / 648000 },
      tour: { nom: "Tour complet (tr)", symbole: "tr", facteur: 2 * Math.PI }
    }
  }
};

/* ---------------- ÉTAT GLOBAL ---------------- */

let categorieActive = "longueur";
let historique = chargerHistorique();
let dernierTexteCopiable = "";
let minuteurCopie = null;
let chargementDevisesEnCours = false;
let devisesChargeesDepuisApi = false;
let dateMajDevises = "";

/* ---------------- SÉLECTION DES ÉLÉMENTS DU DOM ---------------- */

const boutonsCategorie = document.querySelectorAll(".bouton-categorie");
const formulaire = document.getElementById("formulaire-conversion");
const champValeur = document.getElementById("valeur-entree");
const selectDepart = document.getElementById("unite-depart");
const selectArrivee = document.getElementById("unite-arrivee");
const boutonInverser = document.getElementById("bouton-inverser");
const boutonCopier = document.getElementById("bouton-copier");
const boutonReinitialiser = document.getElementById("bouton-reinitialiser");
const feedbackCopie = document.getElementById("feedback-copie");
const messageErreur = document.getElementById("message-erreur");
const resultatPrincipal = document.getElementById("resultat-principal");
const detailFormule = document.getElementById("detail-formule");
const statutDevises = document.getElementById("statut-devises");
const badgeStatutDevises = document.getElementById("badge-statut-devises");
const texteStatutDevises = document.getElementById("texte-statut-devises");
const boutonActualiserTaux = document.getElementById("bouton-actualiser-taux");
const listeHistorique = document.getElementById("liste-historique");
const historiqueVide = document.getElementById("historique-vide");
const boutonViderHistorique = document.getElementById("bouton-vider-historique");

/* ---------------- MISE À JOUR DES TAUX DE DEVISES ---------------- */

function appliquerTauxDevises(tableTaux) {
  let nbMisAJour = 0;
  Object.keys(TAUX_DEVISES).forEach((code) => {
    if (code === "EUR") {
      TAUX_DEVISES.EUR.taux = 1;
      return;
    }
    const nouveauTaux = tableTaux[code];
    if (typeof nouveauTaux === "number" && Number.isFinite(nouveauTaux) && nouveauTaux > 0) {
      TAUX_DEVISES[code].taux = nouveauTaux;
      nbMisAJour += 1;
    }
  });
  return nbMisAJour;
}

function formaterDateApi(chaineUtc) {
  if (!chaineUtc) return "";
  const date = new Date(chaineUtc);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function afficherStatutDevises(mode, message) {
  badgeStatutDevises.className = "badge-statut";
  if (mode === "direct") {
    badgeStatutDevises.classList.add("badge-en-direct");
    badgeStatutDevises.textContent = "Taux en direct";
  } else {
    badgeStatutDevises.classList.add("badge-local");
    badgeStatutDevises.textContent = mode === "chargement" ? "Actualisation…" : "Mode hors ligne";
  }
  texteStatutDevises.textContent = message;
}

function lireCacheDevises() {
  try {
    const brut = localStorage.getItem(CLE_CACHE_DEVISES);
    if (!brut) return null;
    const cache = JSON.parse(brut);
    if (!cache || typeof cache !== "object" || !cache.rates) return null;
    return cache;
  } catch (erreur) {
    console.error("Lecture cache devises impossible :", erreur);
    return null;
  }
}

function ecrireCacheDevises(rates, timeLastUpdateUtc) {
  try {
    localStorage.setItem(
      CLE_CACHE_DEVISES,
      JSON.stringify({
        horodatage: Date.now(),
        timeLastUpdateUtc: timeLastUpdateUtc || "",
        rates
      })
    );
  } catch (erreur) {
    console.error("Sauvegarde cache devises impossible :", erreur);
  }
}

async function actualiserTauxDevises(forcerReseau = false) {
  if (chargementDevisesEnCours) return;

  // Réutilise le cache local pendant 1 heure sauf clic manuel sur Actualiser
  if (!forcerReseau) {
    const cache = lireCacheDevises();
    if (cache && Date.now() - cache.horodatage < DUREE_CACHE_MS) {
      const nb = appliquerTauxDevises(cache.rates);
      if (nb > 0) {
        devisesChargeesDepuisApi = true;
        dateMajDevises = formaterDateApi(cache.timeLastUpdateUtc);
        const precisionDate = dateMajDevises ? ` (${dateMajDevises})` : "";
        afficherStatutDevises(
          "direct",
          `Cours récupérés via ExchangeRate-API${precisionDate}.`
        );
        if (categorieActive === "devises") calculerEtAfficher();
        return;
      }
    }
  }

  chargementDevisesEnCours = true;
  boutonActualiserTaux.disabled = true;
  afficherStatutDevises("chargement", "Récupération des derniers cours de change…");

  const controleur = new AbortController();
  const minuterie = setTimeout(() => controleur.abort(), DELAI_MAX_API_MS);

  try {
    const reponse = await fetch(URL_API_DEVISES, { signal: controleur.signal });
    if (!reponse.ok) {
      throw new Error(`Réponse HTTP ${reponse.status}`);
    }

    const donnees = await reponse.json();
    if (!donnees || donnees.result !== "success" || !donnees.rates) {
      throw new Error("Format de données inattendu");
    }

    const nb = appliquerTauxDevises(donnees.rates);
    if (nb === 0) {
      throw new Error("Aucun taux compatible trouvé");
    }

    devisesChargeesDepuisApi = true;
    dateMajDevises = formaterDateApi(donnees.time_last_update_utc);
    ecrireCacheDevises(donnees.rates, donnees.time_last_update_utc);

    const precisionDate = dateMajDevises ? ` (${dateMajDevises})` : "";
    afficherStatutDevises(
      "direct",
      `Cours récupérés via ExchangeRate-API${precisionDate}.`
    );
  } catch (erreur) {
    console.warn("Impossible d'actualiser les devises :", erreur);
    if (devisesChargeesDepuisApi && dateMajDevises) {
      afficherStatutDevises(
        "local",
        `Actualisation impossible : derniers taux en cache conservés (${dateMajDevises}).`
      );
    } else {
      afficherStatutDevises(
        "local",
        "Connexion indisponible : taux de référence indicatifs utilisés (base 1 EUR = 1,08 USD)."
      );
    }
  } finally {
    clearTimeout(minuterie);
    chargementDevisesEnCours = false;
    boutonActualiserTaux.disabled = false;
    if (categorieActive === "devises") calculerEtAfficher();
  }
}

/* ---------------- FONCTIONS DE CONVERSION ---------------- */

function convertirTemperature(valeur, depart, arrivee) {
  let celsius;
  if (depart === "C") {
    celsius = valeur;
  } else if (depart === "F") {
    celsius = (valeur - 32) * (5 / 9);
  } else if (depart === "K") {
    celsius = valeur - 273.15;
  } else {
    celsius = (valeur - 491.67) * (5 / 9);
  }

  if (celsius < -273.150001) {
    return {
      erreur: "La température ne peut pas être inférieure au zéro absolu (-273,15 °C / 0 K / -459,67 °F / 0 °R)."
    };
  }

  let resultat;
  if (arrivee === "C") {
    resultat = celsius;
  } else if (arrivee === "F") {
    resultat = celsius * (9 / 5) + 32;
  } else if (arrivee === "K") {
    resultat = celsius + 273.15;
  } else {
    resultat = (celsius + 273.15) * (9 / 5);
  }

  return { valeur: resultat };
}

function convertirDevises(valeur, depart, arrivee) {
  const tauxDepart = TAUX_DEVISES[depart].taux;
  const tauxArrivee = TAUX_DEVISES[arrivee].taux;
  return (valeur / tauxDepart) * tauxArrivee;
}

function convertirValeur(valeur, categorie, depart, arrivee) {
  if (categorie === "temperature") {
    return convertirTemperature(valeur, depart, arrivee);
  }

  if (depart === arrivee) {
    return { valeur };
  }

  if (categorie === "devises") {
    return { valeur: convertirDevises(valeur, depart, arrivee) };
  }

  const unites = CATEGORIES[categorie].unites;
  const enBase = valeur * unites[depart].facteur;
  return { valeur: enBase / unites[arrivee].facteur };
}

/* ---------------- VALIDATION & FORMATAGE ---------------- */

function lireNombreValide(texteBrut) {
  const texte = texteBrut.trim();

  if (texte === "") {
    return { valide: false, erreur: "Veuillez saisir une valeur à convertir." };
  }

  const normalise = texte.replace(",", ".");
  const regexNombre = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;

  if (!regexNombre.test(normalise)) {
    return {
      valide: false,
      erreur: "Veuillez saisir un nombre valide (ex. 12,5)."
    };
  }

  const nombre = Number(normalise);
  if (!Number.isFinite(nombre)) {
    return {
      valide: false,
      erreur: "La valeur saisie est trop grande pour être convertie."
    };
  }

  if (!CATEGORIES[categorieActive].autoriseNegatif && nombre < 0) {
    return {
      valide: false,
      erreur: "Veuillez saisir une valeur positive pour cette catégorie."
    };
  }

  return { valide: true, nombre };
}

function formaterNombre(nombre, categorie, codeUnite, estRepere = false) {
  const propre = Math.abs(nombre) < 1e-12 ? 0 : nombre;

  if (propre === 0) {
    if (categorie === "devises") {
      const dec = TAUX_DEVISES[codeUnite] ? TAUX_DEVISES[codeUnite].decimales : 2;
      return new Intl.NumberFormat("fr-FR", {
        minimumFractionDigits: dec,
        maximumFractionDigits: dec
      }).format(0);
    }
    return "0";
  }

  const valeurAbs = Math.abs(propre);

  if (categorie === "devises") {
    const decBase = TAUX_DEVISES[codeUnite] ? TAUX_DEVISES[codeUnite].decimales : 2;
    let minDec = estRepere ? Math.min(decBase, 2) : decBase;
    let maxDec = estRepere ? Math.max(decBase, 4) : decBase;

    if (!estRepere && valeurAbs > 0 && valeurAbs < 0.01) {
      minDec = 4;
      maxDec = 4;
    } else if (!estRepere && decBase === 0 && valeurAbs < 1) {
      minDec = 2;
      maxDec = 2;
    }

    return new Intl.NumberFormat("fr-FR", {
      minimumFractionDigits: minDec,
      maximumFractionDigits: maxDec
    }).format(propre);
  }

  if (categorie === "temperature") {
    return new Intl.NumberFormat("fr-FR", {
      maximumFractionDigits: 2
    }).format(propre);
  }

  if (valeurAbs < 0.000001 || valeurAbs >= 1e12) {
    return propre.toExponential(4).replace(".", ",");
  }

  const maxDecimales = valeurAbs < 1 ? 6 : 4;
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: maxDecimales
  }).format(propre);
}

/* ---------------- MISE À JOUR DE L'INTERFACE ---------------- */

function afficherErreur(texte) {
  messageErreur.textContent = texte;
  champValeur.classList.add("champ-invalide");
  champValeur.setAttribute("aria-invalid", "true");
  resultatPrincipal.textContent = "—";
  detailFormule.textContent = "";
  dernierTexteCopiable = "";
}

function effacerErreur() {
  messageErreur.textContent = "";
  champValeur.classList.remove("champ-invalide");
  champValeur.removeAttribute("aria-invalid");
}

function remplirSelectsUnites(categorie) {
  const config = CATEGORIES[categorie];
  selectDepart.textContent = "";
  selectArrivee.textContent = "";

  Object.entries(config.unites).forEach(([code, info]) => {
    const optionDepart = document.createElement("option");
    optionDepart.value = code;
    optionDepart.textContent = info.nom;
    selectDepart.appendChild(optionDepart);

    const optionArrivee = document.createElement("option");
    optionArrivee.value = code;
    optionArrivee.textContent = info.nom;
    selectArrivee.appendChild(optionArrivee);
  });

  selectDepart.value = config.uniteDepartDefaut;
  selectArrivee.value = config.uniteArriveeDefaut;
}

function calculerEtAfficher() {
  const verification = lireNombreValide(champValeur.value);
  if (!verification.valide) {
    afficherErreur(verification.erreur);
    return null;
  }

  const depart = selectDepart.value;
  const arrivee = selectArrivee.value;
  const conversion = convertirValeur(verification.nombre, categorieActive, depart, arrivee);

  if (conversion.erreur) {
    afficherErreur(conversion.erreur);
    return null;
  }

  if (!Number.isFinite(conversion.valeur)) {
    afficherErreur("Le résultat est trop grand pour être affiché.");
    return null;
  }

  effacerErreur();

  const unites = CATEGORIES[categorieActive].unites;
  const symbDepart = unites[depart].symbole;
  const symbArrivee = unites[arrivee].symbole;

  const texteEntree = formaterNombre(verification.nombre, categorieActive, depart);
  const texteSortie = formaterNombre(conversion.valeur, categorieActive, arrivee);

  const texteResultat = `${texteSortie} ${symbArrivee}`;
  resultatPrincipal.textContent = texteResultat;
  dernierTexteCopiable = `${texteEntree} ${symbDepart} = ${texteResultat}`;

  if (categorieActive === "temperature") {
    detailFormule.textContent = dernierTexteCopiable;
  } else {
    const tauxUnitaire = convertirValeur(1, categorieActive, depart, arrivee).valeur;
    detailFormule.textContent = `Repère : 1 ${symbDepart} = ${formaterNombre(tauxUnitaire, categorieActive, arrivee, true)} ${symbArrivee}`;
  }

  return {
    categorie: CATEGORIES[categorieActive].libelle,
    texte: `${texteEntree} ${symbDepart} → ${texteResultat}`
  };
}

function changerCategorie(nouvelleCategorie) {
  if (!CATEGORIES[nouvelleCategorie]) return;
  categorieActive = nouvelleCategorie;

  boutonsCategorie.forEach((bouton) => {
    const estActif = bouton.dataset.categorie === nouvelleCategorie;
    bouton.classList.toggle("est-actif", estActif);
    bouton.setAttribute("aria-pressed", String(estActif));
  });

  const estDevises = nouvelleCategorie === "devises";
  statutDevises.classList.toggle("est-masque", !estDevises);

  remplirSelectsUnites(nouvelleCategorie);
  calculerEtAfficher();

  if (estDevises && !devisesChargeesDepuisApi) {
    actualiserTauxDevises(false);
  }
}

/* ---------------- COPIE DANS LE PRESSE-PAPIERS ---------------- */

function afficherFeedbackCopie(texte) {
  feedbackCopie.textContent = texte;
  if (minuteurCopie) clearTimeout(minuteurCopie);
  minuteurCopie = setTimeout(() => {
    feedbackCopie.textContent = "";
  }, 2400);
}

async function copierResultat() {
  if (!dernierTexteCopiable) {
    afficherFeedbackCopie("Aucun résultat valide à copier.");
    return;
  }

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(dernierTexteCopiable);
    } else {
      const champTemp = document.createElement("textarea");
      champTemp.value = dernierTexteCopiable;
      champTemp.setAttribute("readonly", "");
      champTemp.style.position = "fixed";
      champTemp.style.opacity = "0";
      document.body.appendChild(champTemp);
      champTemp.select();
      document.execCommand("copy");
      document.body.removeChild(champTemp);
    }
    afficherFeedbackCopie(`Copié : ${dernierTexteCopiable}`);
  } catch (erreur) {
    console.warn("Copie impossible :", erreur);
    afficherFeedbackCopie("Copie automatique indisponible sur ce navigateur.");
  }
}

/* ---------------- HISTORIQUE (LOCALSTORAGE) ---------------- */

function chargerHistorique() {
  try {
    const sauvegarde = localStorage.getItem(CLE_HISTORIQUE);
    const donnees = sauvegarde ? JSON.parse(sauvegarde) : [];
    return Array.isArray(donnees) ? donnees : [];
  } catch (erreur) {
    console.error("Impossible de lire l'historique :", erreur);
    return [];
  }
}

function sauvegarderHistorique() {
  try {
    localStorage.setItem(CLE_HISTORIQUE, JSON.stringify(historique));
  } catch (erreur) {
    console.error("Impossible d'enregistrer l'historique :", erreur);
  }
}

function afficherHistorique() {
  listeHistorique.textContent = "";
  const aDesElements = historique.length > 0;

  historiqueVide.classList.toggle("est-masque", aDesElements);
  boutonViderHistorique.classList.toggle("est-masque", !aDesElements);

  historique.forEach((entree) => {
    const li = document.createElement("li");
    li.className = "item-historique";

    const texte = document.createElement("span");
    texte.textContent = entree.texte;

    const badge = document.createElement("span");
    badge.className = "badge-categorie";
    badge.textContent = entree.categorie;

    li.append(texte, badge);
    listeHistorique.appendChild(li);
  });
}

/* ---------------- ÉVÉNEMENTS ---------------- */

boutonsCategorie.forEach((bouton) => {
  bouton.addEventListener("click", () => {
    changerCategorie(bouton.dataset.categorie);
  });
});

champValeur.addEventListener("input", calculerEtAfficher);
selectDepart.addEventListener("change", calculerEtAfficher);
selectArrivee.addEventListener("change", calculerEtAfficher);

boutonInverser.addEventListener("click", () => {
  const ancienneDepart = selectDepart.value;
  selectDepart.value = selectArrivee.value;
  selectArrivee.value = ancienneDepart;

  boutonInverser.classList.toggle("est-inverse");
  calculerEtAfficher();
});

boutonActualiserTaux.addEventListener("click", () => {
  actualiserTauxDevises(true);
});

boutonCopier.addEventListener("click", copierResultat);

formulaire.addEventListener("submit", (event) => {
  event.preventDefault();
  const resultat = calculerEtAfficher();

  if (!resultat) {
    champValeur.focus();
    return;
  }

  if (!historique.length || historique[0].texte !== resultat.texte) {
    historique.unshift(resultat);
    historique = historique.slice(0, MAX_HISTORIQUE);
    sauvegarderHistorique();
    afficherHistorique();
  }
});

boutonReinitialiser.addEventListener("click", () => {
  champValeur.value = "1";
  remplirSelectsUnites(categorieActive);
  calculerEtAfficher();
  champValeur.focus();
});

boutonViderHistorique.addEventListener("click", () => {
  historique = [];
  sauvegarderHistorique();
  afficherHistorique();
});

/* ---------------- INITIALISATION ---------------- */

remplirSelectsUnites(categorieActive);
calculerEtAfficher();
afficherHistorique();
