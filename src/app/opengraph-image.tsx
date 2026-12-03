import { ogCard, ogContentType, ogSize } from "@/lib/og";

export const size = ogSize;
export const contentType = ogContentType;
export const alt = "PickPair: draw names for Secret Santa, keep the secret.";

/** Default share image for the site (pages without their own). */
export default function Image() {
  return ogCard({
    title: "Draw names. Keep the secret.",
    subtitle: "Free Secret Santa draws for families, offices and churches.",
    chips: ["Households", "Exclusions", "Private links"],
  });
}
