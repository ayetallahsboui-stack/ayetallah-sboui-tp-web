/* =====================================================================
   Sora — Script principal (JavaScript pur)
   Fonctionnalités :
     1. Menu hamburger responsive (ouverture / fermeture)
     2. Filtrage de la carte par catégorie
     3. Validation du formulaire de réservation
     4. Mise à jour automatique de l'année dans le pied de page
   ===================================================================== */

"use strict";

document.addEventListener("DOMContentLoaded", () => {
  initialiserMenuMobile();
  initialiserFiltresCarte();
  initialiserFormulaire();

  const annee = document.getElementById("annee-courante");
  if (annee) {
    annee.textContent = String(new Date().getFullYear());
  }
});

/* ---------- 1. Menu hamburger mobile ---------- */
function initialiserMenuMobile() {
  const boutonMenu = document.getElementById("bouton-menu");
  const navigation = document.getElementById("navigation-principale");
  if (!boutonMenu || !navigation) return;

  const liens = navigation.querySelectorAll("a");

  function basculerMenu(ouvrir) {
    navigation.classList.toggle("est-ouverte", ouvrir);
    boutonMenu.classList.toggle("est-ouvert", ouvrir);
    boutonMenu.setAttribute("aria-expanded", String(ouvrir));
    boutonMenu.setAttribute(
      "aria-label",
      ouvrir ? "Fermer le menu de navigation" : "Ouvrir le menu de navigation"
    );
  }

  boutonMenu.addEventListener("click", () => {
    const estOuvert = boutonMenu.getAttribute("aria-expanded") === "true";
    basculerMenu(!estOuvert);
  });

  // Ferme le menu quand on clique sur un lien
  liens.forEach((lien) => {
    lien.addEventListener("click", () => basculerMenu(false));
  });

  // Ferme le menu avec la touche Échap
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && navigation.classList.contains("est-ouverte")) {
      basculerMenu(false);
      boutonMenu.focus();
    }
  });

  // Ferme le menu si on élargit l'écran au-delà du format mobile
  window.addEventListener("resize", () => {
    if (window.innerWidth > 768 && navigation.classList.contains("est-ouverte")) {
      basculerMenu(false);
    }
  });
}

/* ---------- 2. Filtrage de la carte ---------- */
function initialiserFiltresCarte() {
  const boutons = document.querySelectorAll(".bouton-filtre");
  const cartes = document.querySelectorAll(".plat-carte");
  const compteur = document.getElementById("compteur-plats");
  if (!boutons.length || !cartes.length) return;

  boutons.forEach((bouton) => {
    bouton.addEventListener("click", () => {
      const categorie = bouton.dataset.filtre;

      boutons.forEach((b) => {
        const actif = b === bouton;
        b.classList.toggle("est-actif", actif);
        b.setAttribute("aria-pressed", String(actif));
      });

      let visibles = 0;
      cartes.forEach((carte) => {
        const afficher = categorie === "tous" || carte.dataset.categorie === categorie;
        carte.classList.toggle("est-masque", !afficher);
        if (afficher) visibles += 1;
      });

      if (compteur) {
        compteur.textContent = visibles === 1 ? "1 plat affiché" : `${visibles} plats affichés`;
      }
    });
  });
}

/* ---------- 3. Validation du formulaire de réservation ---------- */
function obtenirDateAujourdhui() {
  const now = new Date();
  const annee = now.getFullYear();
  const mois = String(now.getMonth() + 1).padStart(2, "0");
  const jour = String(now.getDate()).padStart(2, "0");
  return `${annee}-${mois}-${jour}`;
}

function formaterDateFr(dateIso) {
  const [annee, mois, jour] = dateIso.split("-").map(Number);
  const dateObj = new Date(annee, mois - 1, jour);
  return dateObj.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function afficherErreur(champ, message) {
  const zoneErreur = document.getElementById(`erreur-${champ.id}`);
  if (zoneErreur) zoneErreur.textContent = message;

  champ.classList.toggle("champ-invalide", Boolean(message));
  if (message) {
    champ.setAttribute("aria-invalid", "true");
  } else {
    champ.removeAttribute("aria-invalid");
  }
}

function initialiserFormulaire() {
  const formulaire = document.getElementById("formulaire-reservation");
  const champNom = document.getElementById("nom");
  const champDate = document.getElementById("date");
  const champHeure = document.getElementById("heure");
  const champPersonnes = document.getElementById("personnes");
  const champTelephone = document.getElementById("telephone");
  const confirmation = document.getElementById("message-confirmation");

  if (!formulaire || !champNom || !champDate || !champHeure || !champPersonnes) {
    return;
  }

  champDate.min = obtenirDateAujourdhui();

  // Efface l'erreur dès que l'utilisateur corrige le champ
  [champNom, champDate, champHeure, champPersonnes, champTelephone].forEach((champ) => {
    if (!champ) return;
    champ.addEventListener("input", () => {
      afficherErreur(champ, "");
      if (confirmation) confirmation.classList.add("est-masque");
    });
    champ.addEventListener("change", () => afficherErreur(champ, ""));
  });

  formulaire.addEventListener("submit", (event) => {
    event.preventDefault();
    confirmation.classList.add("est-masque");
    confirmation.textContent = "";

    let premierInvalide = null;
    const signaler = (champ, message) => {
      afficherErreur(champ, message);
      if (!premierInvalide) premierInvalide = champ;
    };

    // Nom : obligatoire, au moins 2 lettres
    const nom = champNom.value.trim();
    const regexNom = /^[\p{L}\s'-]{2,60}$/u;
    if (!nom) {
      signaler(champNom, "Veuillez saisir votre nom.");
    } else if (!regexNom.test(nom)) {
      signaler(champNom, "Le nom doit contenir au moins 2 lettres (sans chiffres).");
    } else {
      afficherErreur(champNom, "");
    }

    // Date : obligatoire, >= aujourd'hui, et pas le lundi (fermé)
    const dateVal = champDate.value;
    if (!dateVal) {
      signaler(champDate, "Veuillez choisir une date.");
    } else if (dateVal < obtenirDateAujourdhui()) {
      signaler(champDate, "Choisissez aujourd’hui ou une date future.");
    } else {
      const [a, m, j] = dateVal.split("-").map(Number);
      const jourSemaine = new Date(a, m - 1, j).getDay();
      if (jourSemaine === 1) {
        signaler(champDate, "Le restaurant est fermé le lundi.");
      } else {
        afficherErreur(champDate, "");
      }
    }

    // Heure : obligatoire
    if (!champHeure.value) {
      signaler(champHeure, "Veuillez choisir une heure.");
    } else {
      afficherErreur(champHeure, "");
    }

    // Nombre de personnes : entier entre 1 et 12
    const nbBrut = champPersonnes.value.trim();
    const nb = Number(nbBrut);
    if (!nbBrut || !Number.isInteger(nb)) {
      signaler(champPersonnes, "Indiquez un nombre entier de personnes.");
    } else if (nb < 1 || nb > 12) {
      signaler(champPersonnes, "Choisissez entre 1 et 12 personnes.");
    } else {
      afficherErreur(champPersonnes, "");
    }

    // Téléphone (optionnel) : 8 à 15 chiffres si renseigné
    const tel = champTelephone ? champTelephone.value.trim() : "";
    if (tel) {
      const chiffres = tel.replace(/\D/g, "");
      if (chiffres.length < 8 || chiffres.length > 15) {
        signaler(champTelephone, "Numéro invalide (au moins 8 chiffres).");
      } else {
        afficherErreur(champTelephone, "");
      }
    } else if (champTelephone) {
      afficherErreur(champTelephone, "");
    }

    if (premierInvalide) {
      premierInvalide.focus();
      return;
    }

    // Affichage sécurisé du message de confirmation (sans innerHTML)
    const titre = document.createElement("strong");
    titre.textContent = `Merci ${nom}, votre demande est enregistrée.`;

    const details = document.createElement("p");
    const textePers = nb === 1 ? "1 personne" : `${nb} personnes`;
    details.textContent =
      `Table demandée pour ${textePers} le ${formaterDateFr(dateVal)} à ${champHeure.value.replace(":", "h")}.`;

    confirmation.append(titre, details);
    confirmation.classList.remove("est-masque");
    formulaire.reset();
    champPersonnes.value = "2";
    champDate.min = obtenirDateAujourdhui();
  });
}
