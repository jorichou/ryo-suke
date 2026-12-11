import { resolve, sep } from "node:path";
import sharp from "sharp";
import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection } from "astro:content";
import { renderOgp, type OgpIcon } from "../../lib/ogp/render";
import {
  isPublicImageUrl,
  ogpVariants,
  type OgpVariant,
} from "../../lib/ogp/variants";

export const prerender = true;

export const getStaticPaths = (async () => {
  const posts = await getCollection(
    "posts",
    ({ data }) => !import.meta.env.PROD || !data.draft,
  );
  const generatedVariants = Object.keys(ogpVariants) as OgpVariant[];
  return posts.flatMap(({ slug, data }) => {
    const imageUrl = data.image?.url;
    const variants: OgpVariant[] = !imageUrl
      ? generatedVariants
      : isPublicImageUrl(imageUrl)
        ? ["square"]
        : [];
    return variants.map((variant) => ({
      params: { image: `${slug}/${variant}` },
      props: {
        variant,
        title: data.title,
        genre: data.janre,
        icon: data.ogpIcon,
        imageUrl,
      },
    }));
  });
}) satisfies GetStaticPaths;

async function squarePublicImage(url: string) {
  const pathname = decodeURIComponent(
    new URL(url, "https://example.invalid").pathname,
  );
  const publicDir = resolve("public");
  const imagePath = resolve(publicDir, "." + pathname);
  if (!imagePath.startsWith(publicDir + sep))
    throw new Error(`Invalid public image path: ${url}`);

  const { width, height } = ogpVariants.square;
  return sharp(imagePath)
    .autoOrient()
    .resize(width, height, { fit: "cover" })
    .png()
    .toBuffer();
}

export const GET: APIRoute = async ({ props }) => {
  const { variant, title, genre, icon, imageUrl } = props as {
    variant: OgpVariant;
    title: string;
    genre: string;
    icon?: OgpIcon;
    imageUrl?: string;
  };
  const png = imageUrl
    ? await squarePublicImage(imageUrl)
    : await renderOgp(variant, title, genre, icon);
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png" },
  });
};
