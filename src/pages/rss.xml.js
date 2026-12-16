import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
import { getPostShareImage, resolveOgpImageUrl } from "../lib/ogp/variants";
import { rssPath, siteName } from "../lib/site";

export async function GET(context) {
    const [allPosts, allNews, allWorks] = await Promise.all([
        getCollection("posts"),
        getCollection("news"),
        getCollection("works"),
    ]);
    const isPublished = (item) => !import.meta.env.PROD || !item.data.draft;
    const posts = allPosts.filter(isPublished);
    const news = allNews.filter(isPublished);
    const works = allWorks.filter(isPublished);

    function toRssItem(section, item, image = item.data.image) {
        const link = `/${section}/${item.slug}/`;
        const thumbnailUrl = resolveOgpImageUrl(
            image?.url,
            new URL(link, context.site),
        );
        const escapedUrl = thumbnailUrl
            .replaceAll("&", "&amp;")
            .replaceAll('"', "&quot;")
            .replaceAll("<", "&lt;");

        return {
            title: item.data.title,
            pubDate: item.data.pubDate,
            description: item.data.description || "",
            link,
            customData: `<media:thumbnail url="${escapedUrl}" />`,
        };
    }

    const postItems = posts.map((item) =>
        toRssItem("posts", item, getPostShareImage(item.slug, item.data)),
    );
    const newsItems = news.map((item) => toRssItem("news", item));
    const workItems = works.map((item) => toRssItem("works", item));

    // Combine and sort by date descending
    const rssItems = [...postItems, ...newsItems, ...workItems].sort(
        (a, b) => b.pubDate.valueOf() - a.pubDate.valueOf(),
    );

    const feedUrl = new URL(rssPath, context.site).href;
    const feedImageUrl = new URL("/favicon.png", context.site).href;

    return rss({
        title: siteName,
        description: "Portfolio for Ryosuke",
        site: context.site,
        items: rssItems,
        xmlns: {
            media: "http://search.yahoo.com/mrss/",
            atom: "http://www.w3.org/2005/Atom",
        },
        customData: `
      <language>ja-jp</language>
      <atom:link href="${feedUrl}" rel="self" type="application/rss+xml" />
      <image>
        <url>${feedImageUrl}</url>
        <title>${siteName}</title>
        <link>${context.site.href}</link>
        <width>64</width>
        <height>64</height>
      </image>
    `,
    });
}
