import "./style.css";
import { catalogue } from "./catalogue.ts";
import {
  estTri,
  formatPrix,
  panierVersTexte,
  texteVersPanier,
  trierProduits,
} from "./outils.ts";
import {
  ajouterAuPanier,
  changerQuantite,
  CODE_PROMO,
  codeValide,
  nombreArticles,
  quantiteDans,
  resumeCommande,
  retirerDuPanier,
} from "./panier.ts";
import type { LignePanier, Produit, Tri } from "./types.ts";

const CLE_PANIER = "boutique-panier";

function trouver<T extends HTMLElement>(selecteur: string): T {
  const element = document.querySelector<T>(selecteur);
  if (!element) {
    throw new Error(`Élément ${selecteur} introuvable : vérifiez index.html`);
  }
  return element;
}

const zoneCatalogue = trouver<HTMLDivElement>("#catalogue");
const listePanier = trouver<HTMLUListElement>("#lignes-panier");
const zoneSousTotal = trouver<HTMLElement>("#sous-total");
const zoneRemise = trouver<HTMLElement>("#remise");
const zoneLivraison = trouver<HTMLElement>("#livraison");
const zoneTotal = trouver<HTMLElement>("#total");
const compteur = trouver<HTMLSpanElement>("#compteur");
const champRecherche = trouver<HTMLInputElement>("#recherche");
const filtreCategorie = trouver<HTMLSelectElement>("#filtre-categorie");
const choixTri = trouver<HTMLSelectElement>("#tri");
const messageVide = trouver<HTMLParagraphElement>("#panier-vide");
const boutonVider = trouver<HTMLButtonElement>("#vider-panier");
const formPromo = trouver<HTMLFormElement>("#form-promo");
const champPromo = trouver<HTMLInputElement>("#code-promo");
const messagePromo = trouver<HTMLParagraphElement>("#message-promo");

let panier: LignePanier[] = texteVersPanier(
  localStorage.getItem(CLE_PANIER),
  catalogue,
);
let triActuel: Tri = "aucun";
let codePromoActif = "";

function sauvegarderPanier(): void {
  localStorage.setItem(CLE_PANIER, panierVersTexte(panier));
}

function mettreAJourPanier(nouveauPanier: LignePanier[]): void {
  panier = nouveauPanier;
  sauvegarderPanier();
  afficherPanier();
  afficherCatalogue();
}

function texteStock(produit: Produit, reste: number): string {
  if (produit.stock === 0) return "Rupture de stock";
  if (reste === 0) return "Tout le stock est dans votre panier";
  if (reste <= 3) return `Plus que ${reste} disponible(s)`;
  return `En stock : ${reste}`;
}

function creerCarte(produit: Produit): HTMLElement {
  const carte = document.createElement("article");
  carte.className = "carte";

  const titre = document.createElement("h3");
  titre.textContent = produit.nom;

  const prix = document.createElement("p");
  prix.className = "prix";
  prix.textContent = formatPrix(produit.prix);

  const quantiteActuelle = quantiteDans(panier, produit.id);
  const reste = Math.max(0, produit.stock - quantiteActuelle);

  const stockInfo = document.createElement("p");
  stockInfo.className = "stock";
  stockInfo.textContent = texteStock(produit, reste);

  const bouton = document.createElement("button");
  bouton.type = "button";

  if (produit.stock === 0) {
    bouton.textContent = "Épuisé";
    bouton.disabled = true;
  } else if (reste === 0) {
    bouton.textContent = "Stock atteint";
    bouton.disabled = true;
  } else {
    bouton.textContent = "Ajouter au panier";
    bouton.addEventListener("click", () => {
      mettreAJourPanier(ajouterAuPanier(panier, produit));
    });
  }

  carte.append(titre, prix, stockInfo, bouton);
  return carte;
}

function produitsAffiches(): Produit[] {
  const recherche = champRecherche.value.trim().toLowerCase();
  const categorie = filtreCategorie.value;

  const filtres = catalogue.filter((produit) => {
    const okCategorie =
      categorie === "toutes" || produit.categorie === categorie;
    const okRecherche =
      recherche === "" || produit.nom.toLowerCase().includes(recherche);
    return okCategorie && okRecherche;
  });

  return trierProduits(filtres, triActuel);
}

function afficherCatalogue(): void {
  const produits = produitsAffiches();
  if (produits.length === 0) {
    const vide = document.createElement("p");
    vide.textContent = "Aucun produit ne correspond à votre recherche.";
    zoneCatalogue.replaceChildren(vide);
    return;
  }

  zoneCatalogue.replaceChildren(...produits.map(creerCarte));
}

function creerLignePanier(ligne: LignePanier): HTMLLIElement {
  const li = document.createElement("li");

  const boutonMoins = document.createElement("button");
  boutonMoins.type = "button";
  boutonMoins.textContent = "-";
  boutonMoins.addEventListener("click", () => {
    mettreAJourPanier(changerQuantite(panier, ligne.produit.id, -1));
  });

  const qte = document.createElement("span");
  qte.textContent = String(ligne.quantite);

  const boutonPlus = document.createElement("button");
  boutonPlus.type = "button";
  boutonPlus.textContent = "+";
  boutonPlus.disabled = ligne.quantite >= ligne.produit.stock;
  boutonPlus.addEventListener("click", () => {
    mettreAJourPanier(changerQuantite(panier, ligne.produit.id, 1));
  });

  const texte = document.createElement("span");
  const sousTotalLigne = ligne.produit.prix * ligne.quantite;
  texte.textContent = `${ligne.produit.nom} — ${formatPrix(sousTotalLigne)}`;

  const boutonRetirer = document.createElement("button");
  boutonRetirer.type = "button";
  boutonRetirer.textContent = "Retirer";
  boutonRetirer.addEventListener("click", () => {
    mettreAJourPanier(retirerDuPanier(panier, ligne.produit.id));
  });

  li.append(boutonMoins, qte, boutonPlus, texte, boutonRetirer);
  return li;
}

function afficherPanier(): void {
  listePanier.replaceChildren(...panier.map(creerLignePanier));

  const estVide = panier.length === 0;
  messageVide.hidden = !estVide;
  boutonVider.disabled = estVide;

  compteur.textContent = String(nombreArticles(panier));

  const resume = resumeCommande(panier, codePromoActif);
  zoneSousTotal.textContent = formatPrix(resume.sousTotal);
  zoneRemise.textContent = formatPrix(resume.remise);
  zoneLivraison.textContent =
    resume.livraison === 0 ? "Offerte" : formatPrix(resume.livraison);
  zoneTotal.textContent = formatPrix(resume.total);
}

champRecherche.addEventListener("input", afficherCatalogue);
filtreCategorie.addEventListener("change", afficherCatalogue);

choixTri.addEventListener("change", () => {
  if (estTri(choixTri.value)) {
    triActuel = choixTri.value;
    afficherCatalogue();
  }
});

boutonVider.addEventListener("click", () => {
  if (panier.length === 0) return;
  if (window.confirm("Voulez-vous vraiment vider le panier ?")) {
    mettreAJourPanier([]);
  }
});

formPromo.addEventListener("submit", (event) => {
  event.preventDefault();
  const saisie = champPromo.value.trim();
  if (codeValide(saisie)) {
    codePromoActif = CODE_PROMO;
    messagePromo.textContent = `Code ${CODE_PROMO} appliqué : 10 % de remise.`;
  } else {
    codePromoActif = "";
    messagePromo.textContent = "Code inconnu.";
  }
  afficherPanier();
});

afficherCatalogue();
afficherPanier();