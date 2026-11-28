"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, LockKeyhole, Minus, PencilLine, Plus, Search as SearchIcon, ShoppingBag, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type SyntheticEvent } from "react";
import {
  createSeptemberCustomFlash,
  FLASH_SEPTEMBER_MAX_CUSTOM_FLASHES,
  FLASH_SEPTEMBER_TEST_DEPOSIT_EMAIL,
  formatSeptemberMoney as money,
  getSeptemberFlashCategories,
  getSeptemberCustomFlash,
  priceSeptemberSelection,
  type SeptemberFilterOptions,
  type SeptemberPaymentProvider,
  type SeptemberFlash,
} from "@/src/lib/flashSeptember";
import { emptyClientProfile, readClientProfile, type ClientProfile } from "@/src/lib/clientProfileStorage";
import styles from "./FlashSeptember.module.css";

type ClientAuthStatus = "checking" | "authenticated" | "anonymous";

type ContactValues = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
};

type AgeStatus = "" | "majeur" | "mineur";

const pendingSelectionStorageKey = "bgrumpy-flash-september-pending-selection";

const normalizeFilterValue = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase("fr-FR")
  .replace(/[^a-z0-9]+/g, " ")
  .trim();

const hasFlashPhrase = (item: SeptemberFlash) => {
  const categories = (item.categories ?? []).map(normalizeFilterValue);
  const phraseText = [item.title, item.description ?? "", ...(item.searchTerms ?? [])]
    .map(normalizeFilterValue)
    .join(" ");

  return categories.includes("texte")
    || normalizeFilterValue(item.origin ?? "").includes("lettrage")
    || /\b(citation|lettrage|phrase|texte)\b/.test(phraseText);
};

const hasFlashFlower = (item: SeptemberFlash) =>
  (item.categories ?? []).some((category) => normalizeFilterValue(category) === "fleurs");

const hasFlashCharacter = (item: SeptemberFlash) =>
  (item.categories ?? []).some((category) => ["personnage", "portrait", "cartoon", "anime girl"]
    .includes(normalizeFilterValue(category)));

const getFlashReferences = (items: SeptemberFlash[], allowedReferences: string[]) => {
  const allowed = new Set(allowedReferences.map(normalizeFilterValue));

  return Array.from(new Set(items.flatMap((item) => {
    const origin = item.origin?.trim();
    const categoryReferences = (item.categories ?? []).filter((category) => allowed.has(normalizeFilterValue(category)));

    return [
      ...(origin && allowed.has(normalizeFilterValue(origin)) ? [origin] : []),
      ...categoryReferences,
    ];
  }))).sort((first, second) => first.localeCompare(second, "fr", { sensitivity: "base" }));
};

const protectFlashImage = (event: SyntheticEvent<HTMLElement>) => {
  event.preventDefault();
};

const contactValuesFromProfile = (profile: ClientProfile): ContactValues => ({
  firstName: profile.prenom.trim(),
  lastName: profile.nom.trim(),
  email: profile.email.trim(),
  phone: profile.telephone.trim(),
});

export default function FlashSeptemberClient({ items, filterOptions }: { items: SeptemberFlash[]; filterOptions: SeptemberFilterOptions }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const [step, setStep] = useState<"selection" | "contact">("selection");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [customQuantity, setCustomQuantity] = useState(1);
  const [query, setQuery] = useState("");
  const [paymentProvider, setPaymentProvider] = useState<SeptemberPaymentProvider>("paypal");
  const [previewFlash, setPreviewFlash] = useState<SeptemberFlash | null>(null);
  const [authStatus, setAuthStatus] = useState<ClientAuthStatus>("checking");
  const [accountEmail, setAccountEmail] = useState("");
  const [contactValues, setContactValues] = useState<ContactValues>(contactValuesFromProfile(emptyClientProfile));
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [ageStatus, setAgeStatus] = useState<AgeStatus>("");
  const [ageDeclarationAccepted, setAgeDeclarationAccepted] = useState(false);
  const [activeFlashKinds, setActiveFlashKinds] = useState<string[]>([]);
  const [activeReferences, setActiveReferences] = useState<string[]>([]);
  const [activeThemes, setActiveThemes] = useState<string[]>([]);
  const summary = useRef<HTMLElement>(null);
  const contactForm = useRef<HTMLFormElement>(null);
  const normalizeSearchValue = normalizeFilterValue;
  const flashKindFilters = [
    { id: "phrases", label: "Phrases", matches: hasFlashPhrase },
    { id: "floral", label: "Floral", matches: hasFlashFlower },
    { id: "personnages", label: "Personnages", matches: hasFlashCharacter },
  ].map((filter) => ({
    ...filter,
    count: items.filter(filter.matches).length,
  })).filter((filter) => filter.count > 0);
  const referenceFilters = getFlashReferences(items, filterOptions.references).map((reference) => ({
    id: normalizeSearchValue(reference),
    label: reference,
    count: items.filter((item) => normalizeSearchValue(item.origin ?? "") === normalizeSearchValue(reference)
      || (item.categories ?? []).some((category) => normalizeSearchValue(category) === normalizeSearchValue(reference))).length,
  })).filter((filter) => filter.count > 0);
  const themeFilters = filterOptions.themes.map((theme) => ({
    id: normalizeSearchValue(theme),
    label: theme,
    count: items.filter((item) => (item.categories ?? []).some((category) => normalizeSearchValue(category) === normalizeSearchValue(theme))).length,
  })).filter((filter) => filter.count > 0);
  const filteredItems = items.filter((item) => {
    const queryTerms = normalizeSearchValue(query).split(/\s+/).filter(Boolean);
    const searchableText = [
      item.reference,
      item.title,
      item.origin ?? "",
      item.description ?? "",
      ...(item.searchTerms ?? []),
      ...getSeptemberFlashCategories(item),
      ...(item.categories ?? []),
    ].map(normalizeSearchValue).join(" ");

    const matchesQuery = queryTerms.length === 0 || queryTerms.every((term) => searchableText.includes(term));
    const matchesKinds = activeFlashKinds.length === 0 || flashKindFilters
      .filter((filter) => activeFlashKinds.includes(filter.id))
      .some((filter) => filter.matches(item));
    const matchesReferences = activeReferences.length === 0 || activeReferences.some((reference) =>
      normalizeSearchValue(item.origin ?? "") === reference
      || (item.categories ?? []).some((category) => normalizeSearchValue(category) === reference),
    );
    const matchesThemes = activeThemes.length === 0 || activeThemes.some((theme) =>
      (item.categories ?? []).some((category) => normalizeSearchValue(category) === theme),
    );

    return matchesQuery && matchesKinds && matchesReferences && matchesThemes;
  });
  const hasActiveFilters = activeFlashKinds.length > 0 || activeReferences.length > 0 || activeThemes.length > 0;
  const toggleFilter = (active: string[], setActive: (next: string[]) => void, id: string) => {
    setActive(active.includes(id) ? active.filter((entry) => entry !== id) : [...active, id]);
  };
  const baseSelection = priceSeptemberSelection(selected.flatMap((id) => {
    const item = items.find((flash) => flash.id === id) ?? getSeptemberCustomFlash(id);
    return item ? [item] : [];
  }));
  const selection = accountEmail === FLASH_SEPTEMBER_TEST_DEPOSIT_EMAIL && authStatus === "authenticated"
    ? { ...baseSelection, deposit: 100, remaining: baseSelection.total - 100 }
    : baseSelection;
  const customFlashCount = selection.lines.filter((item) => item.custom).length;
  const availableCustomSlots = FLASH_SEPTEMBER_MAX_CUSTOM_FLASHES - customFlashCount;
  const displayedCustomQuantity = Math.min(customQuantity, Math.max(1, availableCustomSlots));
  const depositDescription = selection.deposit === 100
    ? "Test compte propriétaire : 1 €"
    : `${selection.count} × 20 €`;

  useEffect(() => {
    let cancelled = false;
    const frame = window.requestAnimationFrame(() => {
      const storedProfile = readClientProfile();
      setContactValues(contactValuesFromProfile(storedProfile));

      try {
        const pendingSelection = window.sessionStorage.getItem(pendingSelectionStorageKey);

        if (pendingSelection) {
          const parsed = JSON.parse(pendingSelection) as unknown;
          const validIds = Array.isArray(parsed)
            ? parsed.filter((id): id is string =>
                typeof id === "string" && (items.some((item) => item.id === id && item.status !== "Réservé") || Boolean(getSeptemberCustomFlash(id))),
              )
            : [];

          setSelected(Array.from(new Set(validIds)));
          window.sessionStorage.removeItem(pendingSelectionStorageKey);
        }
      } catch {
        try {
          window.sessionStorage.removeItem(pendingSelectionStorageKey);
        } catch {
          // Storage can be disabled in private browsing; the selection can still be made again.
        }
      }
    });

    fetch("/api/client/session", { cache: "no-store", credentials: "same-origin" })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { authenticated?: boolean; email?: string | null } | null) => {
        if (!cancelled) {
          setAccountEmail(payload?.email?.trim().toLowerCase() ?? "");
          setAuthStatus(payload?.authenticated ? "authenticated" : "anonymous");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAuthStatus("anonymous");
        }
      });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, [items]);

  useEffect(() => {
    if (!previewFlash) return;
    const previousOverflow = document.body.style.overflow;
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewFlash(null);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeWithEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeWithEscape);
    };
  }, [previewFlash]);

  function toggle(id: string) {
    const item = items.find((flash) => flash.id === id);
    if (item?.status === "Réservé") return;

    setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
    setLegalAccepted(false);
    setAgeDeclarationAccepted(false);
    setError("");
    setFieldErrors({});
  }

  function addCustomFlashes() {
    const quantity = Math.min(customQuantity, availableCustomSlots);
    if (!quantity) return;

    setSelected((current) => {
      const nextPosition = Array.from({ length: FLASH_SEPTEMBER_MAX_CUSTOM_FLASHES }, (_, index) => index + 1)
        .filter((position) => !current.includes(createSeptemberCustomFlash(position).id))
        .slice(0, quantity);
      const nextIds = nextPosition.map((position) => createSeptemberCustomFlash(position).id);

      return [...current, ...nextIds];
    });
    setCustomQuantity(1);
    setLegalAccepted(false);
    setAgeDeclarationAccepted(false);
    setError("");
    setFieldErrors({});
  }

  function revealSelection() {
    summary.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function clearFieldError(name: string) {
    setFieldErrors((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  function requireAccount() {
    try {
      window.sessionStorage.setItem(pendingSelectionStorageKey, JSON.stringify(selected));
    } catch {
      // The server-side session check remains the source of truth if storage is unavailable.
    }

    window.location.assign("/flash-septembre?login=1");
  }

  function proceed() {
    if (!selection.count) return;

    if (authStatus !== "authenticated") {
      requireAccount();
      return;
    }

    setFieldErrors({});
    setStep("contact");
    requestAnimationFrame(() => { contactForm.current?.scrollIntoView({ behavior: "smooth", block: "start" }); contactForm.current?.querySelector("input")?.focus({ preventScroll: true }); });
  }

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !selection.count) return;

    if (authStatus !== "authenticated") {
      requireAccount();
      return;
    }

    const form = new FormData(event.currentTarget);
    const nextFieldErrors: Record<string, string> = {};
    const firstName = String(form.get("firstName") ?? "").trim();
    const lastName = String(form.get("lastName") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    const phone = String(form.get("phone") ?? "").trim();
    const customIdea = String(form.get("customIdea") ?? "").trim();
    const emailInput = event.currentTarget.elements.namedItem("email");
    const customReferenceInput = event.currentTarget.elements.namedItem("customReference");

    if (!firstName) nextFieldErrors.firstName = "Indique ton prénom pour continuer.";
    if (!lastName) nextFieldErrors.lastName = "Indique ton nom pour continuer.";
    if (!email) nextFieldErrors.email = "Indique ton adresse email pour continuer.";
    else if (emailInput instanceof HTMLInputElement && !emailInput.validity.valid) nextFieldErrors.email = "Indique une adresse email valide.";
    if (!phone) nextFieldErrors.phone = "Indique ton numéro de téléphone pour continuer.";
    if (customFlashCount > 0 && customIdea.length < 10) nextFieldErrors.customIdea = "Décris ton idée en au moins 10 caractères.";
    if (customFlashCount > 0 && customReferenceInput instanceof HTMLInputElement && !customReferenceInput.files?.length) {
      nextFieldErrors.customReference = "Ajoute une photo ou une inspiration pour ton flash personnalisé.";
    }
    if (!ageStatus) nextFieldErrors.ageStatus = "Indique si la personne tatouée est majeure ou mineure.";
    if (!ageDeclarationAccepted) nextFieldErrors.ageDeclarationAccepted = "Coche l’attestation sur l’honneur pour continuer.";
    if (!legalAccepted) nextFieldErrors.legalAccepted = "Coche l’acceptation des conditions avant de continuer.";

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError("Corrige les informations signalées en rouge avant de continuer.");
      const firstErrorName = Object.keys(nextFieldErrors)[0];
      requestAnimationFrame(() => {
        const firstInvalid = event.currentTarget.querySelector<HTMLElement>(`[name="${firstErrorName}"]`);
        firstInvalid?.focus({ preventScroll: false });
      });
      return;
    }

    setFieldErrors({});
    form.set("selectionIds", JSON.stringify(selected));
    form.set("paymentProvider", paymentProvider);
    form.set("legalAccepted", "true");
    form.set("ageStatus", ageStatus);
    form.set("ageDeclarationAccepted", "true");
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/flash-septembre/checkout", {
        method: "POST",
        body: form,
      });
      const payload = await response.json();
      if (!response.ok || !payload.approvalUrl) throw new Error(payload.error || "Le paiement n’a pas pu être ouvert. Réessaie dans un instant.");
      const target = new URL(payload.approvalUrl);
      const allowedHosts = paymentProvider === "sumup_card"
        ? ["checkout.sumup.com"]
        : ["www.paypal.com", "www.sandbox.paypal.com"];
      if (target.protocol !== "https:" || !allowedHosts.includes(target.hostname)) throw new Error("Le lien de paiement est invalide.");
      window.location.assign(target.href);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Connexion interrompue. Réessaie dans un instant."); setBusy(false); }
  }

  return <main className={styles.page} data-editorial-page>
    <div className={styles.shell} data-page-shell>
      <section className={styles.hero} data-page-hero aria-labelledby="september-title">
        <img
          className={styles.heroImage}
          data-page-hero-image
          src="/flash-septembre-hero.png"
          alt=""
          aria-hidden="true"
          draggable={false}
          onContextMenu={protectFlashImage}
          onDragStart={protectFlashImage}
        />
        <div className={styles.heroOverlay} data-page-hero-overlay aria-hidden="true" />
        <div className={styles.heroVeil} data-page-hero-veil aria-hidden="true" />
        <div className={styles.heroContent} data-page-hero-content>
          <p className={styles.eyebrow} data-page-brand-sub>OFFRE SPÉCIALE 2026</p>
          <div className={styles.heroCopy} data-page-hero-copy>
            <h1 className={styles.heroTitle} id="flash-title" data-page-title><span>JOURNÉES FLASHS</span><span>BLACK FRIDAY</span></h1>
            <p className={styles.heroIntro} data-page-intro>Choisis tes flashs de septembre et réserve ta séance.</p>
            <div className={styles.priceSummary} aria-label="Tarifs des journées flashs">
              <div className={styles.priceItem}><strong className={styles.priceAmount}>60 €</strong><span className={styles.priceLabel}>par flash<small>pour 1 ou 2 flashs</small></span></div>
              <div className={styles.priceItem}><strong className={styles.priceAmount}>50 €</strong><span className={styles.priceLabel}>par flash<small>dès 3 flashs sélectionnés</small></span></div>
            </div>
            <a href="#flashs-disponibles" className={styles.heroCta}>RÉSERVER MES FLASHS <ArrowRight size={18} aria-hidden="true" /></a>
          </div>
        </div>
      </section>
    </div>

    <div className={styles.content}>
      <div className={styles.conditions}>
        <span>Shop privé en maison à Villiers-sur-Morin</span>
        <span>Date proposée sous 24 à 48 h après paiement</span><span>Adresse exacte communiquée après prise de rendez-vous</span>
        <span>Offre Black Friday 2026</span><span>Créneaux limités</span>
      </div>
      <article className={`glass-card ${styles.customCard}`}>
        <span className={styles.customIcon}><PencilLine size={26} strokeWidth={1.5} aria-hidden="true" /></span>
        <div>
          <p className={styles.eyebrow}>Une idée à toi</p><h2>FLASH PERSO À RÉSERVER</h2>
          <p>Choisis le nombre de flashs personnalisés et joins une photo. On t’enverra un mail pour te dire si c’est faisable. Sinon, tu pourras choisir un autre modèle ou demander le remboursement de l’acompte, uniquement si le flash personnalisé n’est pas faisable.</p>
          <div className={styles.customControls}>
            <label className={styles.quantityField} htmlFor="custom-quantity">
              <span>Quantité</span>
              <span className={styles.quantityStepper}>
                <button type="button" disabled={busy || availableCustomSlots === 0 || displayedCustomQuantity <= 1} onClick={() => setCustomQuantity((value) => Math.max(1, value - 1))} aria-label="Retirer un flash personnalisé"><Minus size={17} aria-hidden="true" /></button>
                <output id="custom-quantity" aria-live="polite">{displayedCustomQuantity}</output>
                <button type="button" disabled={busy || availableCustomSlots === 0 || displayedCustomQuantity >= availableCustomSlots} onClick={() => setCustomQuantity((value) => Math.min(availableCustomSlots, value + 1))} aria-label="Ajouter un flash personnalisé"><Plus size={17} aria-hidden="true" /></button>
              </span>
            </label>
            <button type="button" disabled={busy || availableCustomSlots === 0} className={`btn btn-secondary ${styles.secondary}`} onClick={addCustomFlashes}><Plus size={17} aria-hidden="true" /> AJOUTER {displayedCustomQuantity > 1 ? `${displayedCustomQuantity} FLASHS PERSO` : "UN FLASH PERSO"}</button>
          </div>
          {customFlashCount > 0 && <p className={styles.customAdded}><Check size={16} aria-hidden="true" /> {customFlashCount} flash perso ajouté{customFlashCount > 1 ? "s" : ""} à ta sélection</p>}
        </div>
      </article>
      <div className={styles.bookingLayout}>
        <section id="flashs-disponibles" className={styles.gallerySection} aria-labelledby="gallery-title">
          <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>La sélection du shop</p><h2 id="gallery-title">Trouve tes flashs</h2></div><button className={styles.selectionLink} onClick={revealSelection}>Ma sélection <span>{selection.count}</span></button></div>
          <p className={styles.lead}>Sélectionne un ou plusieurs modèles pour ton rendez-vous.</p>
          <section className={styles.filtersPanel} aria-label="Recherche des flashs">
            <div className={styles.filterTopRow}>
              <label className={styles.filterSearch}>
                <SearchIcon aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Rechercher un flash par thème, nom ou référence"
                  placeholder="Rechercher un flash, un nom ou une référence..."
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
            </div>
            <div className={styles.filterSections}>
              {flashKindFilters.length > 0 && <div className={styles.filterGroup} role="group" aria-label="Motifs">
                <div className={styles.filterGroupHeading}><strong>Motifs</strong><span>Un ou plusieurs choix</span></div>
                <div className={styles.filterChips}>
                  {flashKindFilters.map((filter) => <button
                    key={filter.id}
                    type="button"
                    className={`${styles.filterChip} ${activeFlashKinds.includes(filter.id) ? styles.filterChipActive : ""}`}
                    aria-pressed={activeFlashKinds.includes(filter.id)}
                    onClick={() => toggleFilter(activeFlashKinds, setActiveFlashKinds, filter.id)}
                  >{filter.label}<small>{filter.count}</small></button>)}
                </div>
              </div>}
              {referenceFilters.length > 0 && <details className={styles.filterGroup}>
                <summary className={styles.filterGroupHeading}><strong>Dessins animés et références</strong><span>{referenceFilters.length} univers</span></summary>
                <div className={styles.filterChips}>
                  {referenceFilters.map((filter) => <button
                    key={filter.id}
                    type="button"
                    className={`${styles.filterChip} ${activeReferences.includes(filter.id) ? styles.filterChipActive : ""}`}
                    aria-pressed={activeReferences.includes(filter.id)}
                    onClick={() => toggleFilter(activeReferences, setActiveReferences, filter.id)}
                  >{filter.label}<small>{filter.count}</small></button>)}
                </div>
              </details>}
              {themeFilters.length > 0 && <div className={styles.filterGroup} role="group" aria-label="Thèmes principaux">
                <div className={styles.filterGroupHeading}><strong>Thèmes</strong><span>Cinq thèmes principaux</span></div>
                <div className={styles.filterChips}>
                  {themeFilters.map((filter) => <button
                    key={filter.id}
                    type="button"
                    className={`${styles.filterChip} ${activeThemes.includes(filter.id) ? styles.filterChipActive : ""}`}
                    aria-pressed={activeThemes.includes(filter.id)}
                    onClick={() => toggleFilter(activeThemes, setActiveThemes, filter.id)}
                  >{filter.label}<small>{filter.count}</small></button>)}
                </div>
              </div>}
              {hasActiveFilters && <button type="button" className={styles.clearFilters} onClick={() => {
                setActiveFlashKinds([]);
                setActiveReferences([]);
                setActiveThemes([]);
              }}>Effacer les filtres</button>}
            </div>
            <p className={styles.filterResultCount} aria-live="polite">{filteredItems.length} résultat{filteredItems.length > 1 ? "s" : ""}</p>
          </section>
          <div className={styles.gallery}>
            {filteredItems.map((item, index) => {
              const active = selected.includes(item.id); const failed = unavailable.includes(item.id); const reserved = item.status === "Réservé";
              return <article key={item.id} className={`glass-card ${styles.flashCard} ${active ? styles.selectedCard : ""}`}>
                <div className={`${styles.art} ${styles.protectedMedia}`} data-protected-media onContextMenu={protectFlashImage} onDragStart={protectFlashImage}>{item.image && !failed ? <button type="button" className={styles.artButton} onClick={() => setPreviewFlash(item)} aria-label={`Agrandir ${item.reference} ${item.title}`}><Image src={item.image.src} alt={item.image.alt} width={520} height={640} loading={index < 4 ? "eager" : "lazy"} sizes="(min-width: 1180px) 28vw, (min-width: 760px) 38vw, 46vw" unoptimized draggable={false} onContextMenu={protectFlashImage} onDragStart={protectFlashImage} onError={() => { setUnavailable((list) => [...list, item.id]); setSelected((list) => list.filter((id) => id !== item.id)); setLegalAccepted(false); setAgeDeclarationAccepted(false); }} /></button> : <p>{item.custom ? "Flash personnalisé validé" : "Image indisponible"}</p>}</div>
                <span className={`${styles.cardStatus} ${reserved ? styles.cardStatusReserved : ""}`}>{reserved ? "Réservé" : item.status ?? "Disponible"}</span>
                <span className={styles.flashRef}>{item.reference}</span>
                <button type="button" disabled={reserved || failed || busy} aria-pressed={active} aria-label={`${reserved ? "Flash réservé" : active ? "Retirer" : "Réserver"} ${item.reference} ${item.title}`} className={styles.cardReserve} onClick={() => toggle(item.id)}>{reserved ? <LockKeyhole size={16} strokeWidth={1.9} aria-hidden="true" /> : active ? <Check size={18} strokeWidth={1.9} aria-hidden="true" /> : <Plus size={18} strokeWidth={1.9} aria-hidden="true" />}<span>{reserved ? "DÉJÀ RÉSERVÉ" : active ? "RETIRER DE MA SÉLECTION" : "RÉSERVER CE FLASH"}</span></button>
              </article>;
            })}
          </div>
          {!items.length && <p className={`glass-card ${styles.empty}`}>Les modèles disponibles seront ajoutés ici par le shop.</p>}
        </section>

        <aside className={styles.summaryColumn} ref={summary} id="ma-selection" aria-labelledby="selection-title">
          <div className={`glass-card ${styles.summary}`}>
            <p className={styles.eyebrow}>Ton rendez-vous</p><h2 id="selection-title">Ma sélection</h2>
            {!selection.count ? <div className={styles.empty}><Plus size={26} strokeWidth={1.2} aria-hidden="true" /><p>Choisis tes premiers flashs dans la galerie ou ajoute un flash perso.</p><p>20 € d’acompte par flash.</p></div> : <>
              <ul className={styles.lines}>{selection.lines.map((item) => <li key={item.id}>
                {item.image && <span className={styles.protectedThumb} data-protected-media onContextMenu={protectFlashImage} onDragStart={protectFlashImage}><Image src={item.image.src} alt="" width={48} height={58} unoptimized draggable={false} onContextMenu={protectFlashImage} onDragStart={protectFlashImage} /></span>}
                <div><strong>{item.reference} · {item.title}</strong><small>{selection.count >= 3 ? "Tarif Black Friday : 50 € chacun" : "Tarif Black Friday : 60 € chacun"}</small></div><b>{money(item.price)}</b><button type="button" onClick={() => toggle(item.id)} disabled={busy} aria-label={`Retirer ${item.reference}`}><X size={17} aria-hidden="true" /></button>
              </li>)}</ul>
              <dl className={styles.totals} aria-live="polite" aria-atomic="true">
                <div>
                  <dt>{selection.count} flash{selection.count > 1 ? "s" : ""}{selection.count >= 3 && <small>Tarif Black Friday · 50 € chacun</small>}</dt>
                  <dd>{money(selection.total)}</dd>
                </div>
                {selection.discount > 0 && <div className={styles.savings}><dt>Économie par rapport au tarif 60 €</dt><dd>−{money(selection.discount)}</dd></div>}
                <div className={styles.total}><dt>Prix total</dt><dd>{money(selection.total)}</dd></div>
                <div className={styles.deposit}><dt>Acompte à payer<small>{depositDescription}</small></dt><dd>{money(selection.deposit)}</dd></div>
                <div><dt>Reste à payer</dt><dd>{money(selection.remaining)}</dd></div>
              </dl>
              <p className={styles.dateNote}>Le shop confirme ou propose une date dans les 24 à 48 heures suivant le paiement. L’adresse exacte du shop privé à Villiers-sur-Morin est communiquée ensuite.</p>
              <p className={styles.dateNote}>Un compte client est obligatoire pour confirmer la réservation. Tes coordonnées seront reprises automatiquement.</p>
              {step === "selection" && <button className={`btn btn-primary ${styles.primary} ${styles.fullWidth}`} onClick={proceed}>RÉSERVER MES FLASHS <ArrowRight size={18} aria-hidden="true" /></button>}
            </>}
          </div>
          {step === "contact" && <form ref={contactForm} noValidate className={`glass-card ${styles.contact}`} onSubmit={pay} onChange={(event) => { const target = event.target; setError(""); if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) clearFieldError(target.name); }}>
            <p className={styles.eyebrow}>Avant le paiement</p><h2>Tes coordonnées</h2>
            <fieldset disabled={busy}>
              <div className={styles.names}><label className={fieldErrors.firstName ? styles.hasError : ""}>Prénom<input name="firstName" autoComplete="given-name" required maxLength={100} value={contactValues.firstName} aria-invalid={Boolean(fieldErrors.firstName)} onChange={(event) => setContactValues((current) => ({ ...current, firstName: event.target.value }))} />{fieldErrors.firstName && <span className={styles.fieldError} role="alert">{fieldErrors.firstName}</span>}</label><label className={fieldErrors.lastName ? styles.hasError : ""}>Nom<input name="lastName" autoComplete="family-name" required maxLength={100} value={contactValues.lastName} aria-invalid={Boolean(fieldErrors.lastName)} onChange={(event) => setContactValues((current) => ({ ...current, lastName: event.target.value }))} />{fieldErrors.lastName && <span className={styles.fieldError} role="alert">{fieldErrors.lastName}</span>}</label></div>
              <label className={fieldErrors.email ? styles.hasError : ""}>Adresse email<input name="email" type="email" autoComplete="email" required maxLength={254} value={contactValues.email} aria-invalid={Boolean(fieldErrors.email)} onChange={(event) => setContactValues((current) => ({ ...current, email: event.target.value }))} />{fieldErrors.email && <span className={styles.fieldError} role="alert">{fieldErrors.email}</span>}</label>
              <label className={fieldErrors.phone ? styles.hasError : ""}>Téléphone<input name="phone" type="tel" autoComplete="tel" required maxLength={30} value={contactValues.phone} aria-invalid={Boolean(fieldErrors.phone)} onChange={(event) => setContactValues((current) => ({ ...current, phone: event.target.value }))} />{fieldErrors.phone && <span className={styles.fieldError} role="alert">{fieldErrors.phone}</span>}</label>
              {customFlashCount > 0 && <label className={fieldErrors.customIdea ? styles.hasError : ""}>Ton idée de flash perso <span>(obligatoire)</span><textarea name="customIdea" rows={4} required minLength={10} maxLength={3000} aria-invalid={Boolean(fieldErrors.customIdea)} placeholder="Décris ton idée ou colle le lien de ton inspiration." />{fieldErrors.customIdea && <span className={styles.fieldError} role="alert">{fieldErrors.customIdea}</span>}</label>}
              {customFlashCount > 0 && <label className={fieldErrors.customReference ? styles.hasError : ""}>Photo de référence <span>(obligatoire)</span><input name="customReference" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif" required aria-invalid={Boolean(fieldErrors.customReference)} /><small className={styles.fieldHint}>Ajoute une photo ou une capture du modèle que tu souhaites. 8 Mo maximum.</small>{fieldErrors.customReference && <span className={styles.fieldError} role="alert">{fieldErrors.customReference}</span>}</label>}
              <label>Remarques <span>(facultatif)</span><textarea name="notes" rows={3} maxLength={3000} /></label>
              <fieldset className={styles.ageDeclaration}>
                <legend>Âge du client</legend>
                <p className={styles.ageIntro}>Avant le paiement, indique si la personne qui sera tatouée est majeure ou mineure.</p>
                <div className={`${styles.ageChoices} ${fieldErrors.ageStatus ? styles.hasError : ""}`}>
                  <label className={styles.ageChoice}>
                    <input type="radio" name="ageStatus" value="majeur" required checked={ageStatus === "majeur"} onChange={() => setAgeStatus("majeur")} />
                    <span>La personne tatouée est majeure</span>
                  </label>
                  <label className={styles.ageChoice}>
                    <input type="radio" name="ageStatus" value="mineur" required checked={ageStatus === "mineur"} onChange={() => setAgeStatus("mineur")} />
                    <span>La personne tatouée est mineure</span>
                  </label>
                </div>
                {fieldErrors.ageStatus && <p className={styles.fieldError} role="alert">{fieldErrors.ageStatus}</p>}
                {ageStatus === "mineur" && <p className={styles.ageNotice}>Si la personne tatouée est mineure, une autorisation écrite de son représentant légal devra être fournie avant la séance.</p>}
                <label className={`${styles.legalCheckbox} ${fieldErrors.ageDeclarationAccepted ? styles.hasError : ""}`}>
                  <input type="checkbox" name="ageDeclarationAccepted" required checked={ageDeclarationAccepted} aria-invalid={Boolean(fieldErrors.ageDeclarationAccepted)} onChange={(event) => setAgeDeclarationAccepted(event.target.checked)} />
                  <span>Je certifie sur l’honneur que la déclaration concernant l’âge de la personne tatouée est exacte. Si elle est inexacte, le shop se réserve le droit d’annuler la réservation.{ageStatus === "mineur" ? " Si la personne tatouée est mineure, je fournirai l’autorisation écrite de son représentant légal avant la séance." : ""}</span>
                </label>
                {fieldErrors.ageDeclarationAccepted && <p className={styles.fieldError} role="alert">{fieldErrors.ageDeclarationAccepted}</p>}
              </fieldset>
              <fieldset className={styles.paymentMethods}>
                <legend>Moyen de paiement</legend>
                <label className={styles.paymentChoice}>
                  <input type="radio" name="paymentChoice" value="paypal" checked={paymentProvider === "paypal"} onChange={() => setPaymentProvider("paypal")} />
                  <span><strong>PayPal</strong><small>Régler avec ton compte PayPal</small></span>
                </label>
                <label className={styles.paymentChoice}>
                  <input type="radio" name="paymentChoice" value="sumup_card" checked={paymentProvider === "sumup_card"} onChange={() => setPaymentProvider("sumup_card")} />
                  <span><strong>Carte bancaire via SumUp</strong><small>Payer par carte sur la page sécurisée SumUp</small></span>
                </label>
                <p className={styles.paymentMethodsNote}>PayPal et SumUp sont deux paiements séparés. Les données bancaires restent chez le prestataire choisi et ne sont jamais stockées sur le site.</p>
              </fieldset>
            </fieldset>
            <p className={styles.legalLink}><Link href="/cgv/flash-septembre">Consulter les conditions de réservation</Link></p>
            <p className={styles.paymentMethodsNote}>Tu vas être redirigé(e) vers le prestataire choisi pour régler l’acompte affiché ci-dessus. La réservation n’est confirmée qu’après vérification du paiement.</p>
            <div className={styles.legalAcceptance}>
              <p className={styles.legalAcceptanceNote}>L’acompte est non remboursable en cas d’annulation définitive de ta part. En cas de report avec une nouvelle date convenue, il est conservé et déduit du rendez-vous reporté. Les droits légaux applicables restent réservés.</p>
              <label className={`${styles.legalCheckbox} ${fieldErrors.legalAccepted ? styles.hasError : ""}`}>
                <input type="checkbox" name="legalAccepted" required checked={legalAccepted} aria-invalid={Boolean(fieldErrors.legalAccepted)} onChange={(event) => setLegalAccepted(event.target.checked)} />
                <span>J’ai compris que l’acompte de {money(selection.deposit)} est non remboursable en cas d’annulation définitive de ma part ; en cas de report avec une nouvelle date convenue, il est conservé et déduit du rendez-vous reporté ; et j’accepte les conditions de réservation. Si un flash personnalisé n’est pas validé, je peux proposer un autre projet ou demander le remboursement de l’acompte correspondant.</span>
              </label>
              {fieldErrors.legalAccepted && <p className={styles.fieldError} role="alert">{fieldErrors.legalAccepted}</p>}
            </div>
            <p className={styles.paymentInstruction}><strong>Pour accélérer la prise de rendez-vous :</strong> après le paiement, envoie-nous un message privé sur Instagram avec ton nom et ton prénom afin de valider ensemble une date.</p>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <button disabled={busy || !selection.count} className={`btn btn-primary ${styles.primary} ${styles.fullWidth}`} type="submit"><LockKeyhole size={17} aria-hidden="true" />{busy ? "Ouverture du paiement…" : `PAYER L’ACOMPTE DE ${money(selection.deposit)}`}</button><p className={styles.paymentNote}>Paiement sécurisé avec {paymentProvider === "sumup_card" ? "ta carte via SumUp" : paymentProvider === "paypal_card" ? "ta carte via PayPal" : "PayPal"}.</p><button type="button" disabled={busy} className={styles.editSelection} onClick={() => { setStep("selection"); setError(""); setFieldErrors({}); }}><Minus size={14} aria-hidden="true" /> Revenir à ma sélection</button>
          </form>}
        </aside>
      </div>
    </div>
    {selection.count > 0 && <button
      type="button"
      className={styles.cartBubble}
      onClick={revealSelection}
      aria-label={`Voir mon panier : ${selection.count} flash${selection.count > 1 ? "s" : ""}, ${money(selection.total)}`}
    >
      <span className={styles.cartIcon}><ShoppingBag size={19} strokeWidth={1.8} aria-hidden="true" /><span>{selection.count}</span></span>
      <span className={styles.cartLabel}>{selection.count} flash{selection.count > 1 ? "s" : ""} <strong>{money(selection.total)}</strong></span>
      <ArrowRight size={17} strokeWidth={1.8} aria-hidden="true" />
    </button>}
    {previewFlash?.image && <div className={styles.previewBackdrop} role="presentation" onClick={() => setPreviewFlash(null)}>
      <div className={`glass-card ${styles.previewCard}`} role="dialog" aria-modal="true" aria-labelledby="flash-preview-title" onClick={(event) => event.stopPropagation()}>
        <button type="button" className={styles.previewClose} onClick={() => setPreviewFlash(null)} aria-label="Fermer l’aperçu"><X size={21} aria-hidden="true" /></button>
        <div className={`${styles.previewArt} ${styles.protectedMedia}`} data-protected-media onContextMenu={protectFlashImage} onDragStart={protectFlashImage}>
          <span className={styles.previewStatus}>{previewFlash.status ?? "Disponible"}</span>
          <Image src={previewFlash.image.src} alt={previewFlash.image.alt} width={900} height={1100} sizes="(min-width: 760px) 700px, calc(100vw - 44px)" unoptimized draggable={false} onContextMenu={protectFlashImage} onDragStart={protectFlashImage} />
        </div>
        <div className={styles.previewDetails}>
          <p className={styles.previewReference}>{previewFlash.reference}</p>
          <h2 id="flash-preview-title">{previewFlash.title}</h2>
          <p className={styles.previewDescription}>{previewFlash.description ?? `${previewFlash.title}, prêt à être réservé chez B.Grumpy Tattoo.`}</p>
          <dl className={styles.previewMeta}>
            <div><dt>Taille</dt><dd>{previewFlash.size ?? "À préciser"}</dd></div>
            <div><dt>Style</dt><dd>{previewFlash.style ?? "À préciser"}</dd></div>
          </dl>
          <button type="button" disabled={busy || previewFlash.status === "Réservé"} aria-pressed={selected.includes(previewFlash.id)} className={`btn btn-primary ${styles.primary} ${styles.previewSelect}`} onClick={() => { toggle(previewFlash.id); setPreviewFlash(null); }}>
            {previewFlash.status === "Réservé" ? <LockKeyhole size={17} aria-hidden="true" /> : selected.includes(previewFlash.id) ? <Check size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
            {previewFlash.status === "Réservé" ? "FLASH DÉJÀ RÉSERVÉ" : selected.includes(previewFlash.id) ? "RETIRER DE MA SÉLECTION" : "RÉSERVER CE FLASH"}
          </button>
        </div>
      </div>
    </div>}
  </main>;
}
