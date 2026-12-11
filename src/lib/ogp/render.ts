import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";
import { ogpVariants, type OgpVariant } from "./variants";

const paper = "#F7F7F7";
const ink = "#1A1A1A";
const accent = "#E86B79";
const fontfile = resolve("src/lib/ogp/NotoSansJP-Variable.ttf");

const titleWidth = 630;
const titleHeight = 236;

const competitionIcon = "images/action-icon/SolarCupBold-white.svg";
const lifeIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24"><!-- Icon from Vadivam by Praveen Juge - https://github.com/praveenjuge/vadivam/blob/main/LICENSE --><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M3 10h14v4.2c0 2.38 0 3.57-.463 4.48a4.25 4.25 0 0 1-1.857 1.857c-.91.463-2.1.463-4.48.463h-.4c-2.38 0-3.57 0-4.48-.463a4.25 4.25 0 0 1-1.857-1.857C3 17.77 3 16.58 3 14.2Z"/><path d="M17 12h1a3 3 0 0 1 0 6h-1.212M5.5 3c-.9.7-.9 1.05 0 1.75s.9 1.05 0 1.75M10 3c-.9.7-.9 1.05 0 1.75s.9 1.05 0 1.75M14.5 3c-.9.7-.9 1.05 0 1.75s.9 1.05 0 1.75"/></g></svg>`;
const assetIcons = {
  atcoder: competitionIcon,
  competition: competitionIcon,
  research: "images/action-icon/HealthiconsIntegratedDataAndResearch24px.svg",
  code: "images/action-icon/MaterialSymbolsCodeXml.svg",
  figma: "images/skill-icon/Figma-logo.svg",
  python: "images/skill-icon/Python-logo-notext.svg",
  wrench: "images/action-icon/MaterialSymbolsConstruction.svg",
  coffee: lifeIcon,
} as const;

export type OgpIcon = keyof typeof assetIcons | "tools";

const toolsIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96">
  <g fill="none" stroke="#fff" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round">
    <path d="m4 4 3 3m2 2 3 3m3 3 4 4"/>
    <path d="m5 19 10-10m-1-4a4 4 0 0 0 5 5l2-2-3-1-1-3-3 1Z"/>
  </g>
</svg>`;

function iconForGenre(genre: string): OgpIcon {
  switch (genre.trim().toLowerCase()) {
    case "atcoder":
      return "competition";
    case "research":
      return "research";
    case "programming":
      return "code";
    case "tool":
      return "wrench";
    case "life":
      return "coffee";
    default:
      return "tools";
  }
}

async function renderIcon(icon: OgpIcon) {
  const source =
    icon === "tools"
      ? toolsIcon
      : icon === "coffee"
        ? lifeIcon
        : await readFile(resolve("public", assetIcons[icon]), "utf8");
  const whiteIcon = source.replaceAll("currentColor", "#FFFFFF");
  return sharp(Buffer.from(whiteIcon))
    .resize(40, 40, { fit: "contain", background: "#00000000" })
    .png()
    .toBuffer();
}

function escapeMarkup(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function renderText(
  value: string,
  size: number,
  {
    color = ink,
    weight = "Bold",
    width,
  }: {
    color?: string;
    weight?: "Regular" | "Medium" | "Bold";
    width?: number;
  } = {},
) {
  return sharp({
    text: {
      text: `<span foreground="${color}">${escapeMarkup(value)}</span>`,
      font: `Noto Sans JP ${weight} ${size}`,
      fontfile,
      width,
      rgba: true,
      align: "centre",
      wrap: "word-char",
    },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
}

async function renderTitle(title: string) {
  const segmenter = new Intl.Segmenter("ja", { granularity: "grapheme" });
  const valueWithSeriesBreak = title
    .trim()
    .replace(/^(【[^】]+】) *(?=\S)/u, "$1\n");
  const glyphs = Array.from(
    segmenter.segment(valueWithSeriesBreak || "ブログ記事"),
    ({ segment }) => segment,
  );
  const prefix = (length: number) =>
    glyphs.slice(0, length).join("") + (length < glyphs.length ? "…" : "");
  const render = (value: string, size: number) =>
    renderText(value, size, { weight: "Medium", width: titleWidth });
  const fits = ({ info }: Awaited<ReturnType<typeof render>>) =>
    info.width <= titleWidth && info.height <= titleHeight;

  const limit = Math.min(glyphs.length, 512);
  const value = prefix(limit);
  for (const size of [59, 54, 48, 42, 36, 32]) {
    const image = await render(value, size);
    if (fits(image)) return image;
  }

  // Keep unusually long titles legible and crop only the text in the image.
  // The full article title remains available in the page and sharing metadata.
  let best = await render("…", 32);
  let lo = 1;
  let hi = limit - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const image = await render(prefix(mid), 32);
    if (fits(image)) {
      best = image;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best;
}

async function renderGenre(genre: string) {
  const name = genre.trim().replace(/\s+/g, " ") || "Blog";
  const characters = Array.from(name);
  const label =
    characters.length > 24 ? characters.slice(0, 23).join("") + "…" : name;
  const image = await renderText(label, 32, { color: "#FFFFFF" });
  if (image.info.width <= 430 && image.info.height <= 39) return image;
  return sharp(image.data)
    .resize(430, 39, { fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer({ resolveWithObject: true });
}

export async function renderOgp(
  variant: OgpVariant,
  title: string,
  genre: string,
  icon?: OgpIcon,
) {
  const { width, height } = ogpVariants[variant];
  // The 630 px-high reference design is centered in every output variant.
  const offsetY = (height - ogpVariants.wide.height) / 2;
  const badgeIcon = icon ?? iconForGenre(genre);
  const [logo, glyph, category, label, siteName, domain] = await Promise.all([
    sharp(await readFile(resolve("public/izuchi-logo2.svg")))
      .resize(56, 56)
      .png()
      .toBuffer(),
    renderIcon(badgeIcon),
    renderGenre(genre),
    renderTitle(title),
    renderText("Ryosuke", 34),
    renderText("ryo-suke.org", 28, { color: "#6E6E6E", weight: "Regular" }),
  ]);
  const glyphSize = await sharp(glyph).metadata();
  const badgeWidth = Math.max(
    247,
    glyphSize.width + 14 + category.info.width + 56,
  );
  const badgeLeft = Math.floor((width - badgeWidth) / 2);
  const badgeContentLeft = Math.floor(
    (width - glyphSize.width - 14 - category.info.width) / 2,
  );
  const logoWidth = 56;
  const logoGap = 17;
  const domainGap = 19;
  const signatureWidth =
    logoWidth + logoGap + siteName.info.width + domainGap + domain.info.width;
  const signatureLeft = Math.round((width - signatureWidth) / 2);
  const siteNameLeft = signatureLeft + logoWidth + logoGap;
  const domainLeft = siteNameLeft + siteName.info.width + domainGap;
  const centeredTop = (center: number, elementHeight: number) =>
    offsetY + Math.round(center - elementHeight / 2);
  const frame =
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="${width}" height="${height}" fill="${paper}"/>
    <rect x="${badgeLeft}" y="${71 + offsetY}" width="${badgeWidth}" height="59" rx="29.5" fill="${accent}"/>
  </svg>`);
  const logoRing =
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56">
    <circle cx="28" cy="28" r="27.5" fill="none" stroke="#FFFFFF"/>
  </svg>`);
  return sharp(frame)
    .composite([
      {
        input: glyph,
        left: badgeContentLeft,
        top: centeredTop(101, glyphSize.height),
      },
      {
        input: category.data,
        left: badgeContentLeft + glyphSize.width + 14,
        top: centeredTop(101, category.info.height),
      },
      {
        input: label.data,
        left: Math.floor((width - label.info.width) / 2),
        top: centeredTop(315, label.info.height),
      },
      { input: logo, left: signatureLeft, top: 519 + offsetY },
      { input: logoRing, left: signatureLeft, top: 519 + offsetY },
      {
        input: siteName.data,
        left: siteNameLeft,
        top: centeredTop(549, siteName.info.height),
      },
      {
        input: domain.data,
        left: domainLeft,
        top: centeredTop(549, domain.info.height),
      },
    ])
    .png()
    .toBuffer();
}
