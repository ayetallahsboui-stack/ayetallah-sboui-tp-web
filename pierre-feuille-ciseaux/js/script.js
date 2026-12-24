/* =====================================================================
   Jeu Pierre–Feuille–Ciseaux — Script principal (version finale, JS pur)
   Fonctionnalités :
     1. Modes 1 joueur vs IA et 2 joueurs sur le même écran (anti-triche)
     2. Objectif configurable (2 pts, 3 pts, 5 pts ou Partie libre)
     3. Prénoms personnalisables en mode 2 joueurs + série de victoires
     4. Bouton Mode sombre / clair persistant dans localStorage
     5. Barre sonore Jukebox : lecteur YouTube intégré (vidéo/playlist)
        avec playlist sauvegardée + 3 ambiances Web Audio API hors ligne
        + effets sonores (SFX) réactifs aux manches
     6. Historique des manches, confettis de victoire et raccourcis clavier
   ===================================================================== */

"use strict";

/* ---------------- CONSTANTES & CLÉS DE STOCKAGE ---------------- */

const CLE_THEME = "pfcTheme";
const CLE_SFX = "pfcSfx";
const CLE_PLAYLIST_YT = "pfcPlaylistYoutube";
const MAX_PLAYLIST_YT = 8;

const CHOIX_DISPONIBLES = ["pierre", "feuille", "ciseaux"];

const INFOS_CHOIX = {
  pierre: { nom: "Pierre", templateId: "tpl-pierre" },
  feuille: { nom: "Feuille", templateId: "tpl-feuille" },
  ciseaux: { nom: "Ciseaux", templateId: "tpl-ciseaux" }
};

const REGLES_VICTOIRE = {
  pierre: { bat: "ciseaux", explication: "La pierre casse les ciseaux." },
  feuille: { bat: "pierre", explication: "La feuille enveloppe la pierre." },
  ciseaux: { bat: "feuille", explication: "Les ciseaux coupent la feuille." }
};

// Grilles d'accords (fréquences en Hz) pour les 3 ambiances intégrées
const AMBIANCES = {
  lofi: {
    nom: "Lo-Fi doux",
    tempoMs: 2400,
    type: "triangle",
    filtreHz: 620,
    accords: [
      [261.63, 329.63, 392.00, 493.88], // Cmaj7
      [220.00, 261.63, 329.63, 392.00], // Am7
      [174.61, 220.00, 261.63, 329.63], // Fmaj7
      [196.00, 246.94, 293.66, 392.00]  // G6
    ]
  },
  arcade: {
    nom: "Pulse Arcade",
    tempoMs: 280,
    type: "square",
    filtreHz: 950,
    sequence: [
      220.00, 261.63, 329.63, 440.00, 329.63, 261.63,
      196.00, 246.94, 293.66, 392.00, 293.66, 246.94,
      174.61, 220.00, 261.63, 349.23, 261.63, 220.00,
      196.00, 246.94, 329.63, 392.00, 329.63, 246.94
    ]
  },
  zen: {
    nom: "Zen minimal",
    tempoMs: 3600,
    type: "sine",
    filtreHz: 520,
    accords: [
      [146.83, 220.00, 293.66], // D5
      [164.81, 246.94, 329.63], // E5
      [196.00, 293.66, 392.00], // G5
      [146.83, 220.00, 329.63]  // Dsus2
    ]
  }
};

/* ---------------- ÉTAT DU JEU ---------------- */

let adversaire = "ia"; // "ia" ou "deux"
let objectifMode = "5"; // "2", "3", "5" ou "libre"
let scoreJ1 = 0;
let scoreJ2 = 0;
let egalites = 0;
let numeroManche = 0;
let partieTerminee = false;
let tourActuel = 1; // Utilisé en mode 2 joueurs (1 ou 2)
let choixJ1Cache = null;
let serieCamp = null; // "j1" ou "j2"
let serieLongueur = 0;

/* ---------------- ÉTAT AUDIO & YOUTUBE ---------------- */

let contexteAudio = null;
let gainPrincipal = null;
let gainAmbiance = null;
let ambianceActive = "lofi";
let ambianceEnLecture = false;
let minuteurAmbiance = null;
let indexNoteAmbiance = 0;
let volumeActuel = 0.45;
let sfxActifs = chargerPreferenceSfx();
let youtubeActif = null; // { type: "video"|"playlist", id, titre, urlExterne }
let playlistYoutube = chargerPlaylistYoutube();

/* ---------------- SÉLECTION DES ÉLÉMENTS DU DOM ---------------- */

const htmlEl = document.documentElement;
const boutonTheme = document.getElementById("bouton-theme");
const iconeThemeLune = document.getElementById("icone-theme-lune");
const iconeThemeSoleil = document.getElementById("icone-theme-soleil");
const texteTheme = document.getElementById("texte-theme");
const coucheConfettis = document.getElementById("couche-confettis");

const carteJeu = document.getElementById("carte-jeu");
const boutonsAdversaire = document.querySelectorAll("[data-adversaire]");
const boutonsObjectif = document.querySelectorAll("[data-objectif]");
const boutonsChoix = document.querySelectorAll(".bouton-choix");
const boutonReinitialiser = document.getElementById("bouton-reinitialiser");

const panneauNoms = document.getElementById("panneau-noms");
const inputNomJ1 = document.getElementById("nom-j1");
const inputNomJ2 = document.getElementById("nom-j2");

const blocScoreJ1 = document.getElementById("bloc-score-j1");
const blocScoreJ2 = document.getElementById("bloc-score-j2");
const labelScoreJ1 = document.getElementById("label-score-j1");
const labelScoreJ2 = document.getElementById("label-score-j2");
const elScoreJ1 = document.getElementById("score-j1");
const elScoreJ2 = document.getElementById("score-j2");
const elScoreEgalites = document.getElementById("score-egalites");
const elCompteurManches = document.getElementById("compteur-manches");
const elObjectifTexte = document.getElementById("objectif-texte");
const badgeSerie = document.getElementById("badge-serie");
const rangeePointsJ1 = document.getElementById("points-j1");
const rangeePointsJ2 = document.getElementById("points-j2");

const bandeauTour = document.getElementById("bandeau-tour");
const pastilleTour = document.getElementById("pastille-tour");
const texteTour = document.getElementById("texte-tour");

const iconeDuelJ1 = document.getElementById("icone-duel-j1");
const iconeDuelJ2 = document.getElementById("icone-duel-j2");
const campNomJ1 = document.getElementById("camp-nom-j1");
const campNomJ2 = document.getElementById("camp-nom-j2");
const labelDuelJ1 = document.getElementById("label-duel-j1");
const labelDuelJ2 = document.getElementById("label-duel-j2");

const blocResultat = document.getElementById("bloc-resultat");
const libelleResultat = document.getElementById("libelle-resultat");
const messageResultat = document.getElementById("message-resultat");
const detailResultat = document.getElementById("detail-resultat");

const touchePierre = document.getElementById("touche-pierre");
const toucheFeuille = document.getElementById("touche-feuille");
const toucheCiseaux = document.getElementById("touche-ciseaux");
const aideClavier = document.getElementById("aide-clavier");

const listeHistorique = document.getElementById("liste-historique");
const historiqueVide = document.getElementById("historique-vide");
const resumeHistorique = document.getElementById("resume-historique");

// Éléments Jukebox
const dockSonore = document.getElementById("dock-sonore");
const tiroirJukebox = document.getElementById("tiroir-jukebox");
const boutonOuvrirJukebox = document.getElementById("bouton-ouvrir-jukebox");
const boutonFermerTiroir = document.getElementById("bouton-fermer-tiroir");
const ongletsAudio = document.querySelectorAll(".onglet-audio");
const panneauYoutube = document.getElementById("panneau-youtube");
const panneauAmbiance = document.getElementById("panneau-ambiance");

const formulaireYoutube = document.getElementById("formulaire-youtube");
const inputYoutubeUrl = document.getElementById("input-youtube-url");
const inputYoutubeTitre = document.getElementById("input-youtube-titre");
const messageYoutube = document.getElementById("message-youtube");
const blocPlaylistYt = document.getElementById("bloc-playlist-yt");
const listePlaylistYt = document.getElementById("liste-playlist-yt");
const cadreVideoYoutube = document.getElementById("cadre-video-youtube");
const zoneIframeYoutube = document.getElementById("zone-iframe-youtube");
const lienOuvrirYoutube = document.getElementById("lien-ouvrir-youtube");
const boutonArreterYoutube = document.getElementById("bouton-arreter-youtube");

const cartesAmbiance = document.querySelectorAll(".carte-ambiance");
const boutonLectureAmbiance = document.getElementById("bouton-lecture-ambiance");
const iconePlay = document.getElementById("icone-play");
const iconePause = document.getElementById("icone-pause");
const sliderVolume = document.getElementById("slider-volume");
const boutonSfx = document.getElementById("bouton-sfx");
const vinyleMini = document.getElementById("vinyle-mini");
const egaliseur = document.getElementById("egaliseur");
const titrePisteActive = document.getElementById("titre-piste-active");
const statutPisteActive = document.getElementById("statut-piste-active");

/* ---------------- THÈME CLAIR / SOMBRE ---------------- */

function appliquerTheme(theme) {
  const estSombre = theme === "sombre";
  htmlEl.setAttribute("data-theme", estSombre ? "sombre" : "clair");
  boutonTheme.setAttribute("aria-pressed", String(estSombre));
  boutonTheme.setAttribute(
    "aria-label",
    estSombre ? "Passer en mode clair" : "Activer le mode sombre"
  );
  iconeThemeLune.classList.toggle("est-masque", estSombre);
  iconeThemeSoleil.classList.toggle("est-masque", !estSombre);
  texteTheme.textContent = estSombre ? "Clair" : "Sombre";

  try {
    localStorage.setItem(CLE_THEME, estSombre ? "sombre" : "clair");
  } catch (err) {
    console.warn("Impossible de sauvegarder le thème :", err);
  }
}

function initialiserTheme() {
  try {
    const sauvegarde = localStorage.getItem(CLE_THEME);
    if (sauvegarde === "sombre" || sauvegarde === "clair") {
      appliquerTheme(sauvegarde);
      return;
    }
  } catch (err) {
    console.warn("Lecture thème impossible :", err);
  }
  appliquerTheme("clair");
}

/* ---------------- STOCKAGE LOCAL ---------------- */

function chargerPreferenceSfx() {
  try {
    const val = localStorage.getItem(CLE_SFX);
    return val === null ? true : val === "1";
  } catch (err) {
    return true;
  }
}

function chargerPlaylistYoutube() {
  try {
    const brut = localStorage.getItem(CLE_PLAYLIST_YT);
    const data = brut ? JSON.parse(brut) : [];
    return Array.isArray(data) ? data.slice(0, MAX_PLAYLIST_YT) : [];
  } catch (err) {
    return [];
  }
}

function sauvegarderPlaylistYoutube() {
  try {
    localStorage.setItem(CLE_PLAYLIST_YT, JSON.stringify(playlistYoutube));
  } catch (err) {
    console.warn("Sauvegarde playlist impossible :", err);
  }
}

/* ---------------- AUDIO : WEB AUDIO API (AMBIANCE & SFX) ---------------- */

function assurerContexteAudio() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return false;

  if (!contexteAudio) {
    contexteAudio = new AudioCtx();
    gainPrincipal = contexteAudio.createGain();
    gainPrincipal.gain.value = volumeActuel;
    gainPrincipal.connect(contexteAudio.destination);

    gainAmbiance = contexteAudio.createGain();
    gainAmbiance.gain.value = 0.24;
    gainAmbiance.connect(gainPrincipal);
  }

  if (contexteAudio.state === "suspended") {
    contexteAudio.resume().catch(() => {});
  }
  return true;
}

function jouerNoteDouce(frequence, debut, duree, type, volume, filtreHz) {
  if (!contexteAudio || !gainAmbiance) return;
  const osc = contexteAudio.createOscillator();
  const filtre = contexteAudio.createBiquadFilter();
  const env = contexteAudio.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequence, debut);

  filtre.type = "lowpass";
  filtre.frequency.setValueAtTime(filtreHz, debut);

  env.gain.setValueAtTime(0.0001, debut);
  env.gain.exponentialRampToValueAtTime(volume, debut + Math.min(0.18, duree * 0.25));
  env.gain.exponentialRampToValueAtTime(0.0001, debut + duree);

  osc.connect(filtre);
  filtre.connect(env);
  env.connect(gainAmbiance);

  osc.start(debut);
  osc.stop(debut + duree + 0.05);
}

function executerPasAmbiance() {
  if (!ambianceEnLecture || !contexteAudio) return;
  const config = AMBIANCES[ambianceActive];
  const maintenant = contexteAudio.currentTime;

  if (config.accords) {
    const accord = config.accords[indexNoteAmbiance % config.accords.length];
    const duree = config.tempoMs / 1000;
    accord.forEach((freq, i) => {
      jouerNoteDouce(freq, maintenant + i * 0.06, duree * 1.12, config.type, 0.14 / accord.length + 0.04, config.filtreHz);
    });
  } else if (config.sequence) {
    const freq = config.sequence[indexNoteAmbiance % config.sequence.length];
    jouerNoteDouce(freq, maintenant, (config.tempoMs / 1000) * 0.9, config.type, 0.085, config.filtreHz);
  }
  indexNoteAmbiance += 1;
}

function demarrerAmbiance() {
  if (!assurerContexteAudio()) {
    statutPisteActive.textContent = "Audio non supporté par ce navigateur";
    return;
  }

  // Si YouTube est chargé, libère la piste YouTube pour éviter deux sons superposés
  if (youtubeActif) {
    arreterYoutube(true);
  }

  arreterAmbiance();
  ambianceEnLecture = true;
  indexNoteAmbiance = 0;

  executerPasAmbiance();
  minuteurAmbiance = setInterval(executerPasAmbiance, AMBIANCES[ambianceActive].tempoMs);
  mettreAJourInterfaceJukebox();
}

function arreterAmbiance() {
  ambianceEnLecture = false;
  if (minuteurAmbiance) {
    clearInterval(minuteurAmbiance);
    minuteurAmbiance = null;
  }
  mettreAJourInterfaceJukebox();
}

function jouerEffetSonore(nom) {
  if (!sfxActifs) return;
  if (!assurerContexteAudio()) return;

  const t = contexteAudio.currentTime;
  const motifs = {
    clic: [[520, 0, 0.08, "sine", 0.12]],
    gagne: [
      [523.25, 0, 0.12, "triangle", 0.18],
      [659.25, 0.09, 0.18, "triangle", 0.2]
    ],
    perdu: [
      [330.0, 0, 0.14, "sawtooth", 0.07],
      [246.94, 0.11, 0.2, "sawtooth", 0.07]
    ],
    egalite: [
      [392.0, 0, 0.1, "sine", 0.12],
      [392.0, 0.12, 0.12, "sine", 0.12]
    ],
    victoireFinale: [
      [523.25, 0, 0.14, "triangle", 0.22],
      [659.25, 0.11, 0.14, "triangle", 0.22],
      [783.99, 0.22, 0.16, "triangle", 0.24],
      [1046.5, 0.34, 0.38, "triangle", 0.25]
    ],
    defaiteFinale: [
      [392.0, 0, 0.16, "triangle", 0.18],
      [329.63, 0.15, 0.18, "triangle", 0.18],
      [261.63, 0.3, 0.38, "triangle", 0.18]
    ]
  };

  const notes = motifs[nom];
  if (!notes) return;

  notes.forEach(([freq, decalage, duree, type, vol]) => {
    const osc = contexteAudio.createOscillator();
    const env = contexteAudio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t + decalage);
    env.gain.setValueAtTime(0.0001, t + decalage);
    env.gain.exponentialRampToValueAtTime(vol, t + decalage + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, t + decalage + duree);
    osc.connect(env);
    env.connect(gainPrincipal);
    osc.start(t + decalage);
    osc.stop(t + decalage + duree + 0.03);
  });
}

/* ---------------- LECTEUR YOUTUBE INTÉGRÉ ---------------- */

function analyserLienYoutube(entreeBrute) {
  const texte = entreeBrute.trim();
  if (!texte) {
    return { erreur: "Collez un lien YouTube (vidéo ou playlist) ou un identifiant de 11 caractères." };
  }

  // Identifiant vidéo direct (11 caractères)
  if (/^[A-Za-z0-9_-]{11}$/.test(texte)) {
    return {
      type: "video",
      id: texte,
      urlExterne: `https://www.youtube.com/watch?v=${texte}`
    };
  }

  let url;
  try {
    url = new URL(texte.startsWith("http") ? texte : `https://${texte}`);
  } catch (err) {
    return { erreur: "Format de lien invalide. Exemple : https://www.youtube.com/watch?v=..." };
  }

  const hote = url.hostname.replace(/^www\./, "").toLowerCase();
  const hotesValides = ["youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "youtube-nocookie.com"];
  if (!hotesValides.includes(hote)) {
    return { erreur: "Seuls les liens YouTube (youtube.com ou youtu.be) sont acceptés." };
  }

  // Cas youtu.be/ID
  if (hote === "youtu.be") {
    const idCourt = url.pathname.slice(1).split("/")[0];
    if (/^[A-Za-z0-9_-]{11}$/.test(idCourt)) {
      return {
        type: "video",
        id: idCourt,
        urlExterne: `https://www.youtube.com/watch?v=${idCourt}`
      };
    }
    return { erreur: "Identifiant vidéo introuvable dans ce lien youtu.be." };
  }

  // Cas ?v=ID
  const paramV = url.searchParams.get("v");
  if (paramV && /^[A-Za-z0-9_-]{11}$/.test(paramV)) {
    return {
      type: "video",
      id: paramV,
      urlExterne: `https://www.youtube.com/watch?v=${paramV}`
    };
  }

  // Cas /shorts/ID, /embed/ID, /live/ID
  const matchChemin = url.pathname.match(/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/);
  if (matchChemin) {
    return {
      type: "video",
      id: matchChemin[1],
      urlExterne: `https://www.youtube.com/watch?v=${matchChemin[1]}`
    };
  }

  // Cas playlist ?list=ID
  const paramList = url.searchParams.get("list");
  if (paramList && /^[A-Za-z0-9_-]{10,64}$/.test(paramList)) {
    return {
      type: "playlist",
      id: paramList,
      urlExterne: `https://www.youtube.com/playlist?list=${paramList}`
    };
  }

  return { erreur: "Impossible d’extraire une vidéo ou une playlist YouTube valide depuis ce lien." };
}

function afficherMessageYoutube(texte, type = "") {
  messageYoutube.textContent = texte;
  messageYoutube.className = "message-youtube";
  if (type === "erreur") messageYoutube.classList.add("est-erreur");
  if (type === "succes") messageYoutube.classList.add("est-succes");
}

function chargerYoutube(piste, sauvegarder = true) {
  if (ambianceEnLecture) {
    arreterAmbiance();
  }

  youtubeActif = piste;
  zoneIframeYoutube.textContent = "";

  const iframe = document.createElement("iframe");
  const srcEmbed =
    piste.type === "playlist"
      ? `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(piste.id)}&rel=0&autoplay=1`
      : `https://www.youtube-nocookie.com/embed/${encodeURIComponent(piste.id)}?rel=0&autoplay=1`;

  iframe.src = srcEmbed;
  iframe.title = piste.titre;
  iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  iframe.setAttribute("allowfullscreen", "");
  iframe.setAttribute(
    "allow",
    "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
  );

  zoneIframeYoutube.appendChild(iframe);
  cadreVideoYoutube.classList.remove("est-vide");
  lienOuvrirYoutube.href = piste.urlExterne;

  if (sauvegarder) {
    const existe = playlistYoutube.some((item) => item.id === piste.id && item.type === piste.type);
    if (!existe) {
      playlistYoutube.unshift(piste);
      playlistYoutube = playlistYoutube.slice(0, MAX_PLAYLIST_YT);
      sauvegarderPlaylistYoutube();
    }
  }

  afficherPlaylistYoutube();
  mettreAJourInterfaceJukebox();
  afficherMessageYoutube(
    `Chargé : « ${piste.titre} ». Si la lecture ne démarre pas seule, appuyez sur Play dans la vidéo.`,
    "succes"
  );
}

function arreterYoutube(silencieux = false) {
  youtubeActif = null;
  zoneIframeYoutube.textContent = "";
  cadreVideoYoutube.classList.add("est-vide");
  if (!silencieux) {
    afficherMessageYoutube("Vidéo arrêtée.");
  }
  afficherPlaylistYoutube();
  mettreAJourInterfaceJukebox();
}

function afficherPlaylistYoutube() {
  listePlaylistYt.textContent = "";
  const aPistes = playlistYoutube.length > 0;
  blocPlaylistYt.classList.toggle("est-masque", !aPistes);

  playlistYoutube.forEach((piste, index) => {
    const li = document.createElement("li");
    li.className = "item-playlist-yt";
    if (youtubeActif && youtubeActif.id === piste.id && youtubeActif.type === piste.type) {
      li.classList.add("est-en-cours");
    }

    const boutonLire = document.createElement("button");
    boutonLire.type = "button";
    boutonLire.className = "bouton-lire-piste";
    boutonLire.textContent = `▶ ${piste.titre}`;
    boutonLire.title = `Lire ${piste.titre}`;
    boutonLire.addEventListener("click", () => chargerYoutube(piste, false));

    const boutonSuppr = document.createElement("button");
    boutonSuppr.type = "button";
    boutonSuppr.className = "bouton-supprimer-piste";
    boutonSuppr.textContent = "×";
    boutonSuppr.setAttribute("aria-label", `Retirer ${piste.titre}`);
    boutonSuppr.addEventListener("click", () => {
      playlistYoutube.splice(index, 1);
      sauvegarderPlaylistYoutube();
      afficherPlaylistYoutube();
    });

    li.append(boutonLire, boutonSuppr);
    listePlaylistYt.appendChild(li);
  });
}

function mettreAJourInterfaceJukebox() {
  const estEnCoursVisuel = ambianceEnLecture || Boolean(youtubeActif);
  vinyleMini.classList.toggle("est-actif", estEnCoursVisuel);
  egaliseur.classList.toggle("est-actif", estEnCoursVisuel);

  iconePlay.classList.toggle("est-masque", ambianceEnLecture);
  iconePause.classList.toggle("est-masque", !ambianceEnLecture);
  boutonLectureAmbiance.setAttribute("aria-pressed", String(ambianceEnLecture));
  boutonLectureAmbiance.setAttribute(
    "aria-label",
    ambianceEnLecture
      ? "Mettre en pause la musique d’ambiance"
      : "Lancer la musique d’ambiance intégrée"
  );

  if (youtubeActif) {
    titrePisteActive.textContent = youtubeActif.titre;
    statutPisteActive.textContent = "Lecteur YouTube chargé";
  } else if (ambianceEnLecture) {
    titrePisteActive.textContent = AMBIANCES[ambianceActive].nom;
    statutPisteActive.textContent = "Ambiance intégrée active";
  } else {
    titrePisteActive.textContent = "Jukebox prêt";
    statutPisteActive.textContent = "YouTube ou ambiance intégrée";
  }

  boutonSfx.classList.toggle("est-actif", sfxActifs);
  boutonSfx.setAttribute("aria-pressed", String(sfxActifs));
}

function pulserBarreSonore() {
  dockSonore.classList.remove("est-pulsation");
  void dockSonore.offsetWidth;
  dockSonore.classList.add("est-pulsation");
  setTimeout(() => dockSonore.classList.remove("est-pulsation"), 480);
}

function ouvrirOngletAudio(source) {
  ongletsAudio.forEach((btn) => {
    const actif = btn.dataset.source === source;
    btn.classList.toggle("est-actif", actif);
    btn.setAttribute("aria-pressed", String(actif));
  });
  panneauYoutube.classList.toggle("est-masque", source !== "youtube");
  panneauAmbiance.classList.toggle("est-masque", source !== "ambiance");
}

function basculerTiroirJukebox(forcerOuverture) {
  const estReplie = tiroirJukebox.classList.contains("est-replie");
  const ouvrir = typeof forcerOuverture === "boolean" ? forcerOuverture : estReplie;
  tiroirJukebox.classList.toggle("est-replie", !ouvrir);
  boutonOuvrirJukebox.setAttribute("aria-expanded", String(ouvrir));
}

/* ---------------- LOGIQUE & INTERFACE DU JEU ---------------- */

function obtenirNomJ1() {
  if (adversaire === "ia") return "Vous";
  const propre = inputNomJ1.value.trim();
  return propre || "Joueur 1";
}

function obtenirNomJ2() {
  if (adversaire === "ia") return "Ordinateur";
  const propre = inputNomJ2.value.trim();
  return propre || "Joueur 2";
}

function mettreAJourLibelles() {
  const nomJ1 = obtenirNomJ1();
  const nomJ2 = obtenirNomJ2();
  const estDeux = adversaire === "deux";

  labelScoreJ1.textContent = nomJ1;
  labelScoreJ2.textContent = nomJ2;
  campNomJ1.textContent = estDeux ? nomJ1 : "Votre choix";
  campNomJ2.textContent = nomJ2;
  panneauNoms.classList.toggle("est-masque", !estDeux);
  bandeauTour.classList.toggle("est-masque", !estDeux || partieTerminee);

  if (estDeux) {
    touchePierre.textContent = "A (J1) · J (J2)";
    toucheFeuille.textContent = "Z (J1) · K (J2)";
    toucheCiseaux.textContent = "E (J1) · L (J2)";
    aideClavier.textContent = "";
    aideClavier.append(
      `Clavier : ${nomJ1} (`,
      creerStrong("A / Z / E"),
      `) · ${nomJ2} (`,
      creerStrong("J / K / L"),
      ") · ",
      creerStrong("R"),
      " Réinitialiser."
    );
  } else {
    touchePierre.textContent = "Touche 1";
    toucheFeuille.textContent = "Touche 2";
    toucheCiseaux.textContent = "Touche 3";
    aideClavier.textContent = "";
    aideClavier.append(
      "Raccourcis clavier : ",
      creerStrong("1"),
      " Pierre, ",
      creerStrong("2"),
      " Feuille, ",
      creerStrong("3"),
      " Ciseaux, ",
      creerStrong("R"),
      " Réinitialiser."
    );
  }

  mettreAJourBandeauTour();
}

function creerStrong(texte) {
  const s = document.createElement("strong");
  s.textContent = texte;
  return s;
}

function mettreAJourBandeauTour() {
  blocScoreJ1.classList.remove("est-tour-actif");
  blocScoreJ2.classList.remove("est-tour-actif");

  if (adversaire !== "deux" || partieTerminee) {
    bandeauTour.classList.add("est-masque");
    return;
  }

  bandeauTour.classList.remove("est-masque");
  const nomActif = tourActuel === 1 ? obtenirNomJ1() : obtenirNomJ2();
  pastilleTour.textContent = `Tour ${tourActuel}/2`;
  texteTour.textContent = "";
  texteTour.append(
    "Au tour de ",
    creerStrong(nomActif),
    tourActuel === 1
      ? " — coup caché jusqu’à la réponse"
      : " — choisissez pour révéler le duel"
  );

  if (tourActuel === 1) {
    blocScoreJ1.classList.add("est-tour-actif");
  } else {
    blocScoreJ2.classList.add("est-tour-actif");
  }
}

function construirePointsObjectif() {
  rangeePointsJ1.textContent = "";
  rangeePointsJ2.textContent = "";

  if (objectifMode === "libre") {
    rangeePointsJ1.classList.add("est-cache");
    rangeePointsJ2.classList.add("est-cache");
    elObjectifTexte.textContent = "Mode libre";
    return;
  }

  const max = Number(objectifMode);
  rangeePointsJ1.classList.remove("est-cache");
  rangeePointsJ2.classList.remove("est-cache");
  elObjectifTexte.textContent = `Objectif : ${max} pts`;

  for (let i = 0; i < max; i += 1) {
    const p1 = document.createElement("span");
    p1.className = "point-objectif";
    p1.classList.toggle("est-rempli", i < scoreJ1);
    rangeePointsJ1.appendChild(p1);

    const p2 = document.createElement("span");
    p2.className = "point-objectif";
    p2.classList.toggle("est-rempli", i < scoreJ2);
    rangeePointsJ2.appendChild(p2);
  }
}

function relancerAnimation(element, classeAnimation) {
  element.classList.remove(classeAnimation);
  void element.offsetWidth;
  element.classList.add(classeAnimation);
}

function creerIconeTemplate(templateId) {
  const tpl = document.getElementById(templateId);
  return tpl.content.cloneNode(true);
}

function afficherSymboleAttente(conteneur) {
  conteneur.textContent = "";
  const span = document.createElement("span");
  span.className = "symbole-attente";
  span.textContent = "?";
  conteneur.appendChild(span);
}

function lancerConfettis() {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  coucheConfettis.textContent = "";
  const total = 44;
  for (let i = 0; i < total; i += 1) {
    const piece = document.createElement("span");
    piece.className = `confetti confetti-c${i % 5}`;
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.setProperty("--decalage-x", `${(Math.random() - 0.5) * 160}px`);
    piece.style.setProperty("--duree-confetti", `${1.6 + Math.random() * 1.1}s`);
    piece.style.animationDelay = `${Math.random() * 0.35}s`;
    coucheConfettis.appendChild(piece);
  }
  setTimeout(() => {
    coucheConfettis.textContent = "";
  }, 3200);
}

function determinerIssue(choix1, choix2) {
  if (choix1 === choix2) {
    return { statut: "egalite", explication: "Même choix pour les deux camps." };
  }
  if (REGLES_VICTOIRE[choix1].bat === choix2) {
    return { statut: "gagne", explication: REGLES_VICTOIRE[choix1].explication };
  }
  return { statut: "perdu", explication: REGLES_VICTOIRE[choix2].explication };
}

function mettreAJourScores(statut) {
  elScoreJ1.textContent = String(scoreJ1);
  elScoreJ2.textContent = String(scoreJ2);
  elScoreEgalites.textContent = String(egalites);
  elCompteurManches.textContent = `Manche ${numeroManche}`;

  if (statut === "gagne") relancerAnimation(elScoreJ1, "anim-rebond");
  if (statut === "perdu") relancerAnimation(elScoreJ2, "anim-rebond");

  construirePointsObjectif();

  if (serieLongueur >= 2 && serieCamp) {
    const nomSerie = serieCamp === "j1" ? obtenirNomJ1() : obtenirNomJ2();
    badgeSerie.textContent = `Série : ${nomSerie} ×${serieLongueur}`;
    badgeSerie.classList.remove("est-masque");
  } else {
    badgeSerie.classList.add("est-masque");
  }

  const pluriel = numeroManche > 1 ? "s" : "";
  resumeHistorique.textContent = `${numeroManche} manche${pluriel} jouée${pluriel}`;
}

function afficherDuel(choix1, choix2, statut) {
  iconeDuelJ1.textContent = "";
  iconeDuelJ1.appendChild(creerIconeTemplate(INFOS_CHOIX[choix1].templateId));
  labelDuelJ1.textContent = INFOS_CHOIX[choix1].nom;

  iconeDuelJ2.textContent = "";
  iconeDuelJ2.appendChild(creerIconeTemplate(INFOS_CHOIX[choix2].templateId));
  labelDuelJ2.textContent = INFOS_CHOIX[choix2].nom;

  iconeDuelJ1.className = "icone-arene";
  iconeDuelJ2.className = "icone-arene";

  if (statut === "gagne") {
    iconeDuelJ1.classList.add("etat-gagne");
    iconeDuelJ2.classList.add("etat-perdu");
  } else if (statut === "perdu") {
    iconeDuelJ1.classList.add("etat-perdu");
    iconeDuelJ2.classList.add("etat-gagne");
  } else {
    iconeDuelJ1.classList.add("etat-egalite");
    iconeDuelJ2.classList.add("etat-egalite");
  }

  relancerAnimation(iconeDuelJ1, "anim-duel-gauche");
  relancerAnimation(iconeDuelJ2, "anim-duel-droite");
}

function afficherBandeauResultat(statut, titre, message, detail) {
  blocResultat.className = "bloc-resultat";
  if (statut === "gagne") blocResultat.classList.add("est-gagne");
  else if (statut === "perdu") blocResultat.classList.add("est-perdu");
  else if (statut === "egalite") blocResultat.classList.add("est-egalite");

  libelleResultat.textContent = titre;
  messageResultat.textContent = message;
  detailResultat.textContent = detail;
  relancerAnimation(blocResultat, "anim-resultat");
}

function ajouterEntreeHistorique(numero, choix1, choix2, statut) {
  historiqueVide.classList.add("est-masque");

  const li = document.createElement("li");
  li.className = "item-historique";

  const elNum = document.createElement("span");
  elNum.className = "num-manche";
  elNum.textContent = `#${numero}`;

  const elDuel = document.createElement("span");
  elDuel.className = "resume-duel";
  elDuel.textContent = `${obtenirNomJ1()} (${INFOS_CHOIX[choix1].nom}) vs ${obtenirNomJ2()} (${INFOS_CHOIX[choix2].nom})`;

  const elScore = document.createElement("span");
  elScore.className = "score-snapshot";
  elScore.textContent = `${scoreJ1} – ${scoreJ2}`;

  const badge = document.createElement("span");
  badge.className = "badge-manche";
  if (statut === "gagne") {
    badge.classList.add("badge-gagne");
    badge.textContent = adversaire === "ia" ? "Gagné" : obtenirNomJ1();
  } else if (statut === "perdu") {
    badge.classList.add("badge-perdu");
    badge.textContent = adversaire === "ia" ? "Perdu" : obtenirNomJ2();
  } else {
    badge.classList.add("badge-egalite");
    badge.textContent = "Égalité";
  }

  li.append(elNum, elDuel, elScore, badge);
  listeHistorique.prepend(li);
}

function verifierFinPartie() {
  if (objectifMode === "libre") return false;
  const max = Number(objectifMode);
  if (scoreJ1 < max && scoreJ2 < max) return false;

  partieTerminee = true;
  bandeauTour.classList.add("est-masque");
  blocScoreJ1.classList.remove("est-tour-actif");
  blocScoreJ2.classList.remove("est-tour-actif");

  boutonsChoix.forEach((b) => {
    b.disabled = true;
  });
  boutonReinitialiser.classList.add("anim-incitation");

  const j1Gagne = scoreJ1 >= max;
  const nomJ1 = obtenirNomJ1();
  const nomJ2 = obtenirNomJ2();

  if (j1Gagne) {
    carteJeu.classList.add("partie-terminee-victoire");
    blocScoreJ1.classList.add("est-vainqueur");
    blocScoreJ2.classList.add("est-perdant-final");
    afficherBandeauResultat(
      "gagne",
      "Partie remportée !",
      adversaire === "ia"
        ? `Bravo, vous atteignez ${max} points (${scoreJ1} – ${scoreJ2}).`
        : `${nomJ1} remporte la partie (${scoreJ1} – ${scoreJ2}) !`,
      "Cliquez sur « Rejouer / Réinitialiser » pour une nouvelle partie."
    );
    jouerEffetSonore("victoireFinale");
    lancerConfettis();
  } else if (adversaire === "deux") {
    carteJeu.classList.add("partie-terminee-victoire");
    blocScoreJ2.classList.add("est-vainqueur");
    blocScoreJ1.classList.add("est-perdant-final");
    afficherBandeauResultat(
      "gagne",
      "Partie remportée !",
      `${nomJ2} remporte la partie (${scoreJ1} – ${scoreJ2}) !`,
      "Cliquez sur « Rejouer / Réinitialiser » pour une revanche."
    );
    jouerEffetSonore("victoireFinale");
    lancerConfettis();
  } else {
    carteJeu.classList.add("partie-terminee-defaite");
    blocScoreJ2.classList.add("est-vainqueur");
    blocScoreJ1.classList.add("est-perdant-final");
    afficherBandeauResultat(
      "perdu",
      "Partie terminée",
      `L’ordinateur atteint ${max} points (${scoreJ1} – ${scoreJ2}).`,
      "Cliquez sur « Rejouer / Réinitialiser » pour tenter votre revanche."
    );
    jouerEffetSonore("defaiteFinale");
  }
  return true;
}

function resoudreManche(choix1, choix2) {
  const issue = determinerIssue(choix1, choix2);
  numeroManche += 1;

  if (issue.statut === "gagne") {
    scoreJ1 += 1;
    if (serieCamp === "j1") serieLongueur += 1;
    else {
      serieCamp = "j1";
      serieLongueur = 1;
    }
  } else if (issue.statut === "perdu") {
    scoreJ2 += 1;
    if (serieCamp === "j2") serieLongueur += 1;
    else {
      serieCamp = "j2";
      serieLongueur = 1;
    }
  } else {
    egalites += 1;
    serieCamp = null;
    serieLongueur = 0;
  }

  afficherDuel(choix1, choix2, issue.statut);
  mettreAJourScores(issue.statut);
  ajouterEntreeHistorique(numeroManche, choix1, choix2, issue.statut);
  pulserBarreSonore();

  if (!verifierFinPartie()) {
    const nomJ1 = obtenirNomJ1();
    const nomJ2 = obtenirNomJ2();

    if (issue.statut === "gagne") {
      afficherBandeauResultat(
        "gagne",
        "Manche gagnée",
        adversaire === "ia" ? "Vous gagnez cette manche !" : `${nomJ1} remporte la manche !`,
        issue.explication
      );
      jouerEffetSonore("gagne");
    } else if (issue.statut === "perdu") {
      afficherBandeauResultat(
        adversaire === "ia" ? "perdu" : "gagne",
        adversaire === "ia" ? "Manche perdue" : "Manche remportée",
        adversaire === "ia" ? "L’ordinateur remporte cette manche." : `${nomJ2} remporte la manche !`,
        issue.explication
      );
      jouerEffetSonore(adversaire === "ia" ? "perdu" : "gagne");
    } else {
      afficherBandeauResultat(
        "egalite",
        "Égalité",
        "Personne ne marque de point.",
        issue.explication
      );
      jouerEffetSonore("egalite");
    }
  }
}

function jouerAction(choix, sourceJoueur = null) {
  if (partieTerminee || !INFOS_CHOIX[choix]) return;

  // Mode 1 joueur contre l'ordinateur
  if (adversaire === "ia") {
    const choixIA = CHOIX_DISPONIBLES[Math.floor(Math.random() * CHOIX_DISPONIBLES.length)];
    boutonsChoix.forEach((b) => {
      b.classList.toggle("est-selectionne", b.dataset.choix === choix);
    });
    resoudreManche(choix, choixIA);
    return;
  }

  // Mode 2 joueurs sur le même écran (tour par tour anti-triche)
  if (tourActuel === 1) {
    if (sourceJoueur === 2) return; // Ignore les touches J2 pendant le tour J1
    choixJ1Cache = choix;
    tourActuel = 2;

    // Retire tout surlignage sur les boutons pour ne rien révéler à J2
    boutonsChoix.forEach((b) => b.classList.remove("est-selectionne"));

    iconeDuelJ1.className = "icone-arene etat-cache";
    iconeDuelJ1.textContent = "";
    iconeDuelJ1.appendChild(creerIconeTemplate("tpl-verrou"));
    labelDuelJ1.textContent = "Coup validé";

    iconeDuelJ2.className = "icone-arene";
    afficherSymboleAttente(iconeDuelJ2);
    labelDuelJ2.textContent = "À vous de jouer";

    afficherBandeauResultat(
      "neutre",
      "Coup enregistré",
      `Au tour de ${obtenirNomJ2()} !`,
      `Le choix de ${obtenirNomJ1()} reste masqué jusqu’à votre réponse.`
    );
    mettreAJourBandeauTour();
    jouerEffetSonore("clic");
  } else {
    if (sourceJoueur === 1) return; // Ignore les touches J1 pendant le tour J2
    const coup1 = choixJ1Cache;
    choixJ1Cache = null;
    tourActuel = 1;
    boutonsChoix.forEach((b) => b.classList.remove("est-selectionne"));
    resoudreManche(coup1, choix);
    mettreAJourBandeauTour();
  }
}

function reinitialiserPartie() {
  scoreJ1 = 0;
  scoreJ2 = 0;
  egalites = 0;
  numeroManche = 0;
  partieTerminee = false;
  tourActuel = 1;
  choixJ1Cache = null;
  serieCamp = null;
  serieLongueur = 0;

  carteJeu.classList.remove("partie-terminee-victoire", "partie-terminee-defaite");
  blocScoreJ1.classList.remove("est-vainqueur", "est-perdant-final");
  blocScoreJ2.classList.remove("est-vainqueur", "est-perdant-final");
  boutonReinitialiser.classList.remove("anim-incitation");
  coucheConfettis.textContent = "";

  boutonsChoix.forEach((b) => {
    b.disabled = false;
    b.classList.remove("est-selectionne");
  });

  iconeDuelJ1.className = "icone-arene";
  iconeDuelJ2.className = "icone-arene";
  afficherSymboleAttente(iconeDuelJ1);
  afficherSymboleAttente(iconeDuelJ2);
  labelDuelJ1.textContent = "En attente";
  labelDuelJ2.textContent = "En attente";

  listeHistorique.textContent = "";
  historiqueVide.classList.remove("est-masque");

  mettreAJourLibelles();
  mettreAJourScores(null);

  const consigne =
    objectifMode === "libre"
      ? "Enchaînez les manches sans limite de score."
      : `Le premier à ${objectifMode} points remporte la partie.`;

  afficherBandeauResultat(
    "neutre",
    "Prêt à jouer",
    adversaire === "ia"
      ? "Choisissez pierre, feuille ou ciseaux pour commencer."
      : `${obtenirNomJ1()} commence (coup caché anti-triche).`,
    consigne
  );
}

/* ---------------- ÉVÉNEMENTS ---------------- */

boutonTheme.addEventListener("click", () => {
  const actuel = htmlEl.getAttribute("data-theme");
  appliquerTheme(actuel === "sombre" ? "clair" : "sombre");
});

boutonsAdversaire.forEach((btn) => {
  btn.addEventListener("click", () => {
    const nouveau = btn.dataset.adversaire;
    if (nouveau === adversaire) return;
    adversaire = nouveau;
    boutonsAdversaire.forEach((b) => {
      const actif = b.dataset.adversaire === nouveau;
      b.classList.toggle("est-actif", actif);
      b.setAttribute("aria-pressed", String(actif));
    });
    reinitialiserPartie();
  });
});

boutonsObjectif.forEach((btn) => {
  btn.addEventListener("click", () => {
    const nouveau = btn.dataset.objectif;
    if (nouveau === objectifMode) return;
    objectifMode = nouveau;
    boutonsObjectif.forEach((b) => {
      const actif = b.dataset.objectif === nouveau;
      b.classList.toggle("est-actif", actif);
      b.setAttribute("aria-pressed", String(actif));
    });
    reinitialiserPartie();
  });
});

inputNomJ1.addEventListener("input", mettreAJourLibelles);
inputNomJ2.addEventListener("input", mettreAJourLibelles);

boutonsChoix.forEach((btn) => {
  btn.addEventListener("click", () => jouerAction(btn.dataset.choix, null));
});

boutonReinitialiser.addEventListener("click", reinitialiserPartie);

// Raccourcis clavier (ignorés quand l'utilisateur écrit dans un champ texte)
document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const tag = event.target && event.target.tagName ? event.target.tagName : "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

  const touche = event.key.toLowerCase();

  if (touche === "r") {
    reinitialiserPartie();
    return;
  }

  if (adversaire === "ia") {
    if (touche === "1" || touche === "p") jouerAction("pierre", 1);
    else if (touche === "2" || touche === "f") jouerAction("feuille", 1);
    else if (touche === "3" || touche === "c") jouerAction("ciseaux", 1);
  } else {
    // Joueur 1 : A / Z / E — Joueur 2 : J / K / L (ou 1 / 2 / 3)
    if (touche === "a") jouerAction("pierre", 1);
    else if (touche === "z") jouerAction("feuille", 1);
    else if (touche === "e") jouerAction("ciseaux", 1);
    else if (touche === "j" || touche === "1") jouerAction("pierre", 2);
    else if (touche === "k" || touche === "2") jouerAction("feuille", 2);
    else if (touche === "l" || touche === "3") jouerAction("ciseaux", 2);
  }
});

// Événements Jukebox
boutonOuvrirJukebox.addEventListener("click", () => basculerTiroirJukebox());
boutonFermerTiroir.addEventListener("click", () => basculerTiroirJukebox(false));

ongletsAudio.forEach((btn) => {
  btn.addEventListener("click", () => ouvrirOngletAudio(btn.dataset.source));
});

formulaireYoutube.addEventListener("submit", (event) => {
  event.preventDefault();
  const analyse = analyserLienYoutube(inputYoutubeUrl.value);
  if (analyse.erreur) {
    afficherMessageYoutube(analyse.erreur, "erreur");
    inputYoutubeUrl.focus();
    return;
  }

  const titreLibre = inputYoutubeTitre.value.trim();
  const titre =
    titreLibre ||
    (analyse.type === "playlist"
      ? `Playlist YouTube (${analyse.id.slice(0, 6)})`
      : `Piste YouTube (${analyse.id.slice(0, 6)})`);

  chargerYoutube(
    {
      type: analyse.type,
      id: analyse.id,
      titre,
      urlExterne: analyse.urlExterne
    },
    true
  );

  inputYoutubeUrl.value = "";
  inputYoutubeTitre.value = "";
});

boutonArreterYoutube.addEventListener("click", () => arreterYoutube(false));

cartesAmbiance.forEach((carte) => {
  carte.addEventListener("click", () => {
    const mode = carte.dataset.ambiance;
    if (!AMBIANCES[mode]) return;
    ambianceActive = mode;
    indexNoteAmbiance = 0;

    cartesAmbiance.forEach((c) => {
      const actif = c.dataset.ambiance === mode;
      c.classList.toggle("est-actif", actif);
      c.setAttribute("aria-pressed", String(actif));
    });

    demarrerAmbiance();
  });
});

boutonLectureAmbiance.addEventListener("click", () => {
  if (ambianceEnLecture) {
    arreterAmbiance();
  } else {
    demarrerAmbiance();
  }
});

sliderVolume.addEventListener("input", () => {
  volumeActuel = Number(sliderVolume.value) / 100;
  if (gainPrincipal && contexteAudio) {
    gainPrincipal.gain.setTargetAtTime(volumeActuel, contexteAudio.currentTime, 0.04);
  }
});

boutonSfx.addEventListener("click", () => {
  sfxActifs = !sfxActifs;
  try {
    localStorage.setItem(CLE_SFX, sfxActifs ? "1" : "0");
  } catch (err) {
    console.warn("Sauvegarde SFX impossible :", err);
  }
  mettreAJourInterfaceJukebox();
  if (sfxActifs) jouerEffetSonore("clic");
});

/* ---------------- INITIALISATION ---------------- */

initialiserTheme();
afficherPlaylistYoutube();
mettreAJourInterfaceJukebox();
reinitialiserPartie();
