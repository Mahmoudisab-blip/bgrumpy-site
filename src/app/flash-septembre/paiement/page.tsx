import { redirect } from "next/navigation";

export default async function LegacyFlashSeptemberPaymentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (Array.isArray(value)) value.forEach((entry) => query.append(key, entry));
    else if (value !== undefined) query.set(key, value);
  });
  redirect(`/journees-flashs/paiement${query.size ? `?${query.toString()}` : ""}`);
}
