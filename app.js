const TYPES = { apero: "Apéro", entree: "Entrée", plat: "Plat", dessert: "Dessert" };
const filtres = { type: null, tags: new Set(), texte: "" };
let recettes = [];
let personnes = 4;

const $ = (id) => document.getElementById(id);
const simple = (t) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function el(nom, texte, attributs = {}) {
  const e = document.createElement(nom);
  if (texte != null) e.textContent = texte;
  for (const [cle, valeur] of Object.entries(attributs)) e.setAttribute(cle, valeur);
  return e;
}

function bouton(texte, actif, action) {
  const b = el("button", texte, { type: "button", "aria-pressed": actif });
  b.onclick = action;
  return b;
}

function infos(r) {
  const temps = (r.preparation || 0) + (r.cuisson || 0);
  return [TYPES[r.type], temps && `${temps} min`, ...r.tags].filter(Boolean).join(" · ");
}

// La photo disparaît simplement si son adresse ne répond plus.
function photo(r) {
  const img = el("img", null, { src: r.photo, alt: r.titre, class: "photo", loading: "lazy" });
  img.onerror = () => img.remove();
  return img;
}

function afficherListe() {
  // Une seule catégorie à la fois ; les tags, eux, se cumulent.
  $("types").replaceChildren(...[[null, "Tout"], ...Object.entries(TYPES)].map(([cle, nom]) =>
    bouton(nom, filtres.type === cle, () => {
      filtres.type = cle;
      afficherListe();
    })));

  const tags = [...new Set(recettes.flatMap((r) => r.tags))].sort((a, b) => a.localeCompare(b, "fr"));
  $("tags").replaceChildren(...tags.map((tag) =>
    bouton(`#${tag}`, filtres.tags.has(tag), () => {
      if (!filtres.tags.delete(tag)) filtres.tags.add(tag);
      afficherListe();
    })));

  const visibles = recettes.filter((r) =>
    (!filtres.type || r.type === filtres.type) &&
    [...filtres.tags].every((t) => r.tags.includes(t)) &&
    simple([r.titre, ...r.ingredients.map((i) => i.nom)].join(" ")).includes(simple(filtres.texte)));

  $("cartes").replaceChildren(...visibles.map((r) => {
    const lien = el("a", null, { href: `#${r.id}` });
    if (r.photo) lien.append(photo(r));
    lien.append(el("h2", r.titre), el("p", infos(r), { class: "infos" }));
    const li = el("li");
    li.append(lien);
    return li;
  }));
  $("vide").hidden = visibles.length > 0;
}

// Les quantités du fichier sont données pour recette.personnes.
function ingredient(i, facteur) {
  if (i.quantite == null) return i.nom;
  let q = i.quantite * facteur;
  let unite = i.unite || "";
  if (unite === "ml" && q >= 1000) { q /= 1000; unite = "l"; }
  if (unite === "g" && q >= 1000) { q /= 1000; unite = "kg"; }
  const nombre = q.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
  if (unite === "poignée" && q >= 2) unite = "poignées";
  if (!unite) {
    const nom = q >= 2 ? i.pluriel || i.nom : i.nom;
    const fractions = { 0.25: "¼", 0.5: "½", 0.75: "¾" };
    const entier = Math.floor(q), reste = fractions[q - entier];
    return `${reste ? (entier || "") + reste : nombre} ${nom}`;
  }
  const liaison = /^[aeiouyàâéèêîôûh]/i.test(i.nom) ? "d'" : "de ";
  return `${nombre} ${unite} ${liaison}${i.nom}`;
}

function afficherFiche(r) {
  const ingredients = el("ul");
  const compte = el("strong");
  const remplir = () => {
    compte.textContent = `${personnes} personne${personnes > 1 ? "s" : ""}`;
    ingredients.replaceChildren(...r.ingredients.map((i) => el("li", ingredient(i, personnes / r.personnes))));
  };
  const changer = (delta) => { personnes = Math.max(1, personnes + delta); remplir(); };

  const moins = el("button", "−", { type: "button", "aria-label": "Une personne de moins" });
  const plus = el("button", "+", { type: "button", "aria-label": "Une personne de plus" });
  moins.onclick = () => changer(-1);
  plus.onclick = () => changer(1);
  const reglage = el("div", null, { class: "personnes" });
  reglage.append(moins, compte, plus);

  const etapes = el("ol");
  etapes.append(...r.etapes.map((e) => el("li", e)));

  $("fiche").replaceChildren(
    el("a", "← Toutes les recettes", { href: "#" }),
    el("h1", r.titre),
    el("p", infos(r), { class: "infos" }),
    ...(r.photo ? [photo(r)] : []),
    reglage,
    el("h2", "Ingrédients"), ingredients,
    el("h2", "Préparation"), etapes,
    ...(r.note ? [el("h2", "Note"), el("p", r.note)] : []));
  if (r.source?.startsWith("https://")) {
    $("fiche").append(el("a", "Recette d'origine", { href: r.source, target: "_blank", rel: "noopener" }));
  }
  remplir();
}

function router() {
  const r = recettes.find((x) => x.id === location.hash.slice(1));
  $("liste").hidden = !!r;
  $("fiche").hidden = !r;
  personnes = 4;
  if (r) afficherFiche(r); else afficherListe();
  window.scrollTo(0, 0);
}

$("recherche").oninput = (e) => { filtres.texte = e.target.value; afficherListe(); };
window.onhashchange = router;

fetch("recettes.json", { cache: "no-cache" })
  .then((reponse) => reponse.json())
  .then((donnees) => { recettes = donnees; router(); })
  .catch(() => { $("vide").textContent = "Impossible de charger les recettes."; $("vide").hidden = false; });
