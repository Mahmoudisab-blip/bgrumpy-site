import type { Metadata } from "next";
import { listSeptemberFilterOptions, listSeptemberFlashs } from "@/src/lib/serverFlashSeptemberCatalog";
import FlashSeptemberClient from "../flash-septembre/FlashSeptemberClient";

export const metadata: Metadata = {
  title: "Journées Flashs Black Friday 2026 | B.Grumpy Tattoo",
  description: "Offre Black Friday : 60 € par flash pour 1 ou 2 flashs, puis 50 € par flash dès le troisième, dans la limite des créneaux disponibles.",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  referrer: "same-origin",
};
export const dynamic = "force-dynamic";

export default async function JourneesFlashsPage() {
  const [items, filterOptions] = await Promise.all([
    listSeptemberFlashs(),
    listSeptemberFilterOptions(),
  ]);
  return <FlashSeptemberClient items={items} filterOptions={filterOptions} />;
}
