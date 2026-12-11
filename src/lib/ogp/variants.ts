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

export function getPostShareImage(
    slug: string,
    { image, title }: { image?: { url: string; alt: string }; title: string },
) {
    if (image?.url && !isPublicImageUrl(image.url)) return image;

    return {
        url: ogpImagePath(slug, "square"),
        alt: (image?.url ? image.alt : undefined) ?? title,
        ...ogpVariants.square,
    };
}

export function resolveOgpImageUrl(
    imageUrl: string | undefined,
    pageUrl: string | URL,
) {
    return new URL(imageUrl || "/ryosuke-ogp.jpg", pageUrl).href;
}
