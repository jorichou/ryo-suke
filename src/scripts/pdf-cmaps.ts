const cmapUrls = import.meta.glob<string>("/node_modules/pdfjs-dist/cmaps/*.bcmap", {
    eager: true,
    import: "default",
    query: "?url&no-inline",
});

export class PdfCMapFactory {
    async fetch({ kind, filename }: { kind: string; filename: string }): Promise<Uint8Array> {
        if (kind !== "cMapUrl") {
            throw new Error(`No PDF.js asset configured for ${kind}`);
        }

        const url = cmapUrls[`/node_modules/pdfjs-dist/cmaps/${filename}`];
        if (!url) throw new Error(`Unknown PDF CMap: ${filename}`);

        const response = await fetch(url);
        if (!response.ok) throw new Error(`Could not load PDF CMap: ${filename}`);
        return new Uint8Array(await response.arrayBuffer());
    }
}
