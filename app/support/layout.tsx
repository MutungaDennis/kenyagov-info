import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Support CitizenGuide.KE",
  description:
    "Support independent, ad-free Kenyan civic guides. Funded by readers—not political parties, government ministries, or foreign donor agendas.",
  path: "/support",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
