import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";
import { ogpVariants, type OgpVariant } from "./variants";

const paper = "#FFF9F6";
const ink = "#212121";
const accent = "#E86B79";
const fontfile = resolve("src/lib/ogp/NotoSansJP-Bold.ttf");

// The artwork uses square-master coordinates. Shorter variants show its central rows.
const layout = {
  left: 124,
  logoY: 352,
  titleY: 600,
  titleWidth: 700,
  titleHeight: 252,
  iconX: 964,
  iconY: 600,
  iconRadius: 84,
  ruleY: 809,
};

const assetIcons = {
  atcoder: "images/action-icon/SolarCupBold-white.svg",
  research: "images/action-icon/HealthiconsIntegratedDataAndResearch24px.svg",
  code: "images/action-icon/MaterialSymbolsCodeXml.svg",
  figma: "images/skill-icon/Figma-logo.svg",
  python: "images/skill-icon/Python-logo-notext.svg",
  wrench: "images/action-icon/MaterialSymbolsConstruction.svg",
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
      return "atcoder";
    case "research":
      return "research";
    case "programming":
      return "code";
    case "tool":
      return "wrench";
    default:
      return "tools";
  }
}

async function renderIcon(icon: OgpIcon) {
  const source =
    icon === "tools"
      ? toolsIcon
      : await readFile(resolve("public", assetIcons[icon]), "utf8");
  const whiteIcon = source.replaceAll("currentColor", "#FFFFFF");
  return sharp(Buffer.from(whiteIcon))
    .resize(88, 88, { fit: "contain", background: "#00000000" })
    .png()
    .toBuffer();
}

function escapeMarkup(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

async function renderTitle(title: string, width: number, height: number) {
  const segmenter = new Intl.Segmenter("ja", { granularity: "grapheme" });
  const glyphs = Array.from(
    segmenter.segment(title.trim() || "ブログ記事"),
    ({ segment }) => segment,
  );
  const prefix = (length: number) =>
    glyphs.slice(0, length).join("") + (length < glyphs.length ? "…" : "");
  const render = (value: string, size: number) =>
    sharp({
      text: {
        text: `<span foreground="${ink}">${escapeMarkup(value)}</span>`,
        font: `Noto Sans JP Bold ${size}`,
        fontfile,
        width,
        rgba: true,
        wrap: "word-char",
      },
    })
      .png()
      .toBuffer({ resolveWithObject: true });

  const limit = Math.min(glyphs.length, 512);
  const value = prefix(limit);
  for (const size of [64, 60, 54, 48, 42, 36, 32]) {
    const image = await render(value, size);
    if (image.info.height <= height) return image;
  }

  // Keep unusually long titles legible and crop only the text in the image.
  // The full article title remains available in the page and sharing metadata.
  let best = await render("…", 32);
  let lo = 1;
  let hi = limit - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const image = await render(prefix(mid), 32);
    if (image.info.height <= height) {
      best = image;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best;
}

export async function renderOgp(
  variant: OgpVariant,
  title: string,
  genre: string,
  icon?: OgpIcon,
) {
  const { width, height } = ogpVariants[variant];
  const {
    left,
    logoY,
    iconX,
    iconY,
    iconRadius,
    titleY,
    titleWidth,
    titleHeight,
    ruleY,
  } = layout;
  const cropTop = (ogpVariants.square.height - height) / 2;
  const frame =
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="${width}" height="${height}" fill="${paper}"/>
    <circle cx="${iconX}" cy="${iconY - cropTop}" r="${iconRadius}" fill="${accent}"/>
    <rect x="${left}" y="${ruleY - cropTop}" width="84" height="6" rx="3" fill="${accent}"/>
  </svg>`);
  const [logo, glyph, label] = await Promise.all([
    sharp(await readFile(resolve("public/izuchi-logo2.svg")))
      .resize(68, 68)
      .png()
      .toBuffer(),
    renderIcon(icon ?? iconForGenre(genre)),
    renderTitle(title, titleWidth, titleHeight),
  ]);
  return sharp(frame)
    .composite([
      { input: logo, left, top: logoY - cropTop },
      { input: glyph, left: iconX - 44, top: iconY - cropTop - 44 },
      {
        input: label.data,
        left,
        top: titleY - cropTop - Math.round(label.info.height / 2),
      },
    ])
    .png()
    .toBuffer();
}
