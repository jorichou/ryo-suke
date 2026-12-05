export const ogpVariants = {
  wide: { width: 1200, height: 630 },
  landscape: { width: 1200, height: 900 },
  square: { width: 1200, height: 1200 },
} as const;

export type OgpVariant = keyof typeof ogpVariants;

export function ogpImagePath(slug: string, variant: OgpVariant) {
  return `/ogp/${slug}/${variant}.png`;
}

export function isPublicImageUrl(url: string) {
  return /^\/(?![\/\\])/.test(url);
}
