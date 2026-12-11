export const ogpVariants = {
  wide: { width: 1200, height: 630 },
  landscape: { width: 840, height: 630 },
  square: { width: 630, height: 630 },
} as const;

export type OgpVariant = keyof typeof ogpVariants;

export function ogpImagePath(slug: string, variant: OgpVariant) {
  return `/ogp/${slug}/${variant}.png`;
}

export function getPostShareImage(slug: string, { title }: { title: string }) {
  return {
    url: ogpImagePath(slug, "square"),
    alt: title,
    ...ogpVariants.square,
  };
}

export function resolveOgpImageUrl(
  imageUrl: string | undefined,
  pageUrl: string | URL,
) {
  return new URL(imageUrl || "/ryosuke-ogp.jpg", pageUrl).href;
}
