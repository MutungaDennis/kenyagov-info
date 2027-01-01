import { redirect } from "next/navigation";
import { buildPageMetadata } from "@/lib/seo";
import { getSupportIntent } from "../actions";
import CheckoutClient from "./CheckoutClient";

export const metadata = buildPageMetadata({
  title: "Complete your support – CitizenGuide.KE",
  description: "Securely complete your contribution to CitizenGuide.KE.",
  path: "/support/checkout",
});

export default async function SupportCheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ intentId?: string }>;
}) {
  const { intentId } = await searchParams;
  if (!intentId) {
    redirect("/support");
  }

  const intent = await getSupportIntent(intentId);
  if (!intent) {
    redirect("/support");
  }

  return <CheckoutClient intent={intent} />;
}
