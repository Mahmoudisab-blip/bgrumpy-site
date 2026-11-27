import type { SeptemberFlash } from "@/src/lib/flashSeptember";
import { flashSeptemberAdditionalMetadataBySlot } from "./flashSeptemberAdditional";
import { flashSeptemberCuratedMetadataBySlot } from "./flashSeptemberCurated";
import { flashSeptemberMetadataBySlot } from "./flashSeptemberMetadata";
import { flashSeptemberNewUploadMetadataBySlot } from "./flashSeptemberNewUploads";

// This catalogue belongs only to the private September flash page. The files
// are kept separate from the shop's regular /flash catalogue.
export const FLASH_SEPTEMBER_PUBLISHED_FLASH_COUNT = 381;
export const FLASH_SEPTEMBER_LEGACY_FLASH_COUNT = Object.keys(flashSeptemberMetadataBySlot).length;
export const FLASH_SEPTEMBER_METADATA_VERSION = 3;
export const FLASH_SEPTEMBER_ASSET_VERSION = "2026-11-27-upload-2";
export const FLASH_SEPTEMBER_RETIRED_FLASH_IDS = ["flash-septembre-339", "flash-septembre-108"] as const;

export const flashSeptemberPublishedFlashs: SeptemberFlash[] = Array.from(
  { length: FLASH_SEPTEMBER_PUBLISHED_FLASH_COUNT },
  (_, index) => index + 1,
).filter((slot) => slot !== 339).map(
  (slot) => {
    const index = slot - 1;
    const reference = `F${String(index + 1).padStart(3, "0")}`;
    const extension = index + 1 <= 361 ? "png" : "jpg";
    const file = `flash-${String(index + 1).padStart(3, "0")}.${extension}`;
    const metadata = {
      ...flashSeptemberMetadataBySlot[index + 1],
      ...flashSeptemberAdditionalMetadataBySlot[index + 1],
      ...flashSeptemberCuratedMetadataBySlot[index + 1],
      ...flashSeptemberNewUploadMetadataBySlot[index + 1],
    };

    return {
      ...metadata,
      metadataVersion: FLASH_SEPTEMBER_METADATA_VERSION,
      id: `flash-septembre-${String(index + 1).padStart(3, "0")}`,
      reference,
      title: metadata.title ?? `Flash ${reference}`,
      status: "Disponible",
      description: metadata.description ?? "Modèle disponible pour les Journées flashs.",
      image: {
        src: `/flash-septembre/flashes/${file}?v=${FLASH_SEPTEMBER_ASSET_VERSION}`,
        alt: `Flash ${reference}`,
      },
    };
  },
);
