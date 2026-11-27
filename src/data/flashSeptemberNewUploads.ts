import type { SeptemberFlash } from "@/src/lib/flashSeptember";

type NewUploadMetadata = Partial<Pick<
  SeptemberFlash,
  "categories" | "description" | "origin" | "searchTerms" | "style" | "title"
>>;

const lettering = "Lettrage fourni par l’artiste";

export const flashSeptemberNewUploadMetadataBySlot: Record<number, NewUploadMetadata> = {
  362: {
    title: "Trust the unknown",
    description: "Lettrage « Trust the unknown » avec un croissant de lune.",
    categories: ["Soleil & Lune", "Astral"],
    style: "Minimaliste",
    origin: lettering,
    searchTerms: ["trust the unknown", "unknown", "croissant de lune", "lune", "moon", "confiance en l’inconnu", "citation anglaise"],
  },
  363: {
    title: "Love fiercely",
    description: "Lettrage « Love fiercely » accompagné d’un cœur.",
    categories: [],
    style: "Minimaliste",
    origin: lettering,
    searchTerms: ["love fiercely", "love", "amour", "aimer intensément", "cœur", "coeur", "heart", "citation anglaise"],
  },
  364: {
    title: "Good things take time",
    description: "Lettrage « Good things take time » en trois lignes.",
    categories: [],
    style: "Minimaliste",
    origin: lettering,
    searchTerms: ["good things take time", "good things", "take time", "patience", "temps", "citation motivation", "citation anglaise"],
  },
  365: {
    title: "Keep the wonder",
    description: "Lettrage « Keep the wonder » avec une étoile.",
    categories: ["Étoiles"],
    style: "Minimaliste",
    origin: lettering,
    searchTerms: ["keep the wonder", "wonder", "émerveillement", "curiosité", "étoile", "star", "citation anglaise"],
  },
  366: {
    title: "Take the leap",
    description: "Lettrage « Take the leap » avec une étoile filante.",
    categories: ["Étoiles"],
    style: "Minimaliste",
    origin: lettering,
    searchTerms: ["take the leap", "leap", "oser", "saut", "courage", "étoile", "star", "citation anglaise"],
  },
  367: {
    title: "Make your own magic",
    description: "Lettrage « Make your own magic » avec une étoile.",
    categories: ["Magie", "Étoiles"],
    style: "Minimaliste",
    origin: lettering,
    searchTerms: ["make your own magic", "magic", "magie", "étoile", "star", "citation anglaise"],
  },
  368: {
    title: "Stay curious",
    description: "Lettrage « Stay curious » avec une étoile.",
    categories: ["Étoiles"],
    style: "Minimaliste",
    origin: lettering,
    searchTerms: ["stay curious", "curious", "curieux", "curiosité", "étoile", "star", "citation anglaise"],
  },
  369: {
    title: "Let it unfold",
    description: "Lettrage « Let it unfold » terminé par une rose en bouton.",
    categories: ["Fleurs", "Botanique", "Nature"],
    style: "Floral",
    origin: lettering,
    searchTerms: ["let it unfold", "unfold", "fleur", "fleurs", "rose", "bouton de rose", "botanique", "citation anglaise"],
  },
  370: {
    title: "Always becoming",
    description: "Lettrage « Always becoming » souligné d’une flèche.",
    categories: [],
    style: "Minimaliste",
    origin: lettering,
    searchTerms: ["always becoming", "becoming", "évolution", "transformation", "devenir", "flèche", "citation anglaise"],
  },
  371: {
    title: "Oser encore",
    description: "Lettrage « Oser encore » accompagné d’une étoile.",
    categories: ["Étoiles"],
    style: "Minimaliste",
    origin: lettering,
    searchTerms: ["oser encore", "oser", "courage", "étoile", "star", "motivation"],
  },
};
