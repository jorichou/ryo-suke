import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection } from "astro:content";
import { renderOgp, type OgpIcon } from "../../lib/ogp/render";
import { ogpVariants, type OgpVariant } from "../../lib/ogp/variants";

export const prerender = true;

export const getStaticPaths = (async () => {
  const posts = await getCollection(
    "posts",
    ({ data }) => !import.meta.env.PROD || !data.draft,
  );
  const generatedVariants = Object.keys(ogpVariants) as OgpVariant[];
  return posts.flatMap(({ slug, data }) => {
    const variants: OgpVariant[] = data.image?.url
      ? ["square"]
      : generatedVariants;
    return variants.map((variant) => ({
      params: { image: `${slug}/${variant}` },
      props: {
        variant,
        title: data.title,
        genre: data.janre,
        icon: data.ogpIcon,
      },
    }));
  });
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const { variant, title, genre, icon } = props as {
    variant: OgpVariant;
    title: string;
    genre: string;
    icon?: OgpIcon;
  };
  const png = await renderOgp(variant, title, genre, icon);
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png" },
  });
};
