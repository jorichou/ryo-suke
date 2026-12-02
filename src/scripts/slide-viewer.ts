interface Deck {
    count: number;
    render: (page: number, canvas: HTMLCanvasElement) => Promise<void>;
    dispose: () => Promise<void> | void;
}

async function openDeck(data: ArrayBuffer, name: string): Promise<Deck> {
    if (/\.pdf$/i.test(name)) {
        const [pdfjs, worker, { PdfCMapFactory }] = await Promise.all([
            import("pdfjs-dist"),
            import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
            import("./pdf-cmaps"),
        ]);
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        const task = pdfjs.getDocument({ data, cMapPacked: true, BinaryDataFactory: PdfCMapFactory });
        const pdf = await task.promise.catch(async (error) => {
            await task.destroy();
            throw error;
        });

        return {
            count: pdf.numPages,
            async render(pageNumber, canvas) {
                const page = await pdf.getPage(pageNumber);
                const original = page.getViewport({ scale: 1 });
                const viewport = page.getViewport({ scale: 1600 / Math.max(original.width, original.height) });
                canvas.width = Math.ceil(viewport.width);
                canvas.height = Math.ceil(viewport.height);
                try {
                    await page.render({ canvas, viewport }).promise;
                } finally {
                    page.cleanup();
                }
            },
            dispose: () => task.destroy(),
        };
    }

    if (/\.pptx$/i.test(name)) {
        const { PptxRenderer } = await import("pptx-browser");
        const pptx = new PptxRenderer();
        try {
            await pptx.load(data);
        } catch (error) {
            pptx.destroy();
            throw error;
        }

        return {
            count: pptx.slideCount,
            render: (page, canvas) => pptx.renderSlide(page - 1, canvas, 1600),
            dispose: () => pptx.destroy(),
        };
    }

    throw new Error("Unsupported file type");
}

export class SlideViewer extends HTMLElement {
    connectedCallback() {
        const slide = this.querySelector<HTMLCanvasElement>(".slide")!;
        const ambient = this.querySelector<HTMLCanvasElement>(".ambient")!;
        const previous = this.querySelector<HTMLButtonElement>(".previous")!;
        const next = this.querySelector<HTMLButtonElement>(".next")!;
        const counter = this.querySelector<HTMLOutputElement>(".page-number")!;
        const stage = this.querySelector<HTMLElement>(".stage")!;
        const expand = this.querySelector<HTMLButtonElement>(".expand")!;
        const expandedView = this.querySelector<HTMLDialogElement>(".expanded-view")!;
        const status = this.querySelector<HTMLElement>(".status")!;
        const input = this.querySelector<HTMLInputElement>("input");
        const filename = this.querySelector<HTMLElement>(".file-name");
        const slides = this.querySelector<HTMLElement>(".slides")!;
        let deck: Deck | undefined;
        let generation = 0;
        let page = 0;
        let rendering = false;

        function updateControls() {
            const atStart = page <= 1;
            const atEnd = !deck || page >= deck.count;
            if ((atStart && document.activeElement === previous) || (atEnd && document.activeElement === next)) {
                slides.focus();
            }
            previous.disabled = atStart;
            next.disabled = atEnd;
        }

        async function showPage(target: number) {
            const active = deck;
            if (!active || rendering || target < 1 || target > active.count) return;
            const request = generation;
            rendering = true;
            status.hidden = true;
            updateControls();

            try {
                const canvas = document.createElement("canvas");
                await active.render(target, canvas);
                if (request !== generation) return;

                slide.width = canvas.width;
                slide.height = canvas.height;
                slide.getContext("2d")!.drawImage(canvas, 0, 0);
                ambient.width = 128;
                ambient.height = Math.max(1, Math.min(256, Math.round(128 * canvas.height / canvas.width)));
                ambient.getContext("2d")!.drawImage(canvas, 0, 0, ambient.width, ambient.height);
                page = target;
                counter.textContent = `${page}/${active.count}`;
                slide.setAttribute("aria-label", `スライド ${page} / ${active.count}`);
                for (const element of [slide, ambient, counter, expand, previous, next]) element.hidden = false;
            } catch {
                if (request !== generation) return;
                status.textContent = "スライドを表示できませんでした。";
                status.hidden = false;
            } finally {
                if (request === generation) {
                    rendering = false;
                    updateControls();
                }
            }
        }

        async function load(source: File | URL) {
            expandedView.close();
            const request = ++generation;
            const oldDeck = deck;
            deck = undefined;
            page = 0;
            rendering = false;
            updateControls();
            for (const element of [slide, ambient, counter, expand, previous, next]) element.hidden = true;
            status.textContent = "スライドを読み込み中…";
            status.hidden = false;
            const name = source instanceof File ? source.name : source.pathname.split("/").pop()!;
            if (filename) filename.textContent = name;

            try {
                await oldDeck?.dispose();
                const data = source instanceof File ? await source.arrayBuffer() : await fetch(source).then((response) => {
                    if (!response.ok) throw new Error("Document request failed");
                    return response.arrayBuffer();
                });
                if (request !== generation) return;
                const loaded = await openDeck(data, name);
                if (request !== generation || !loaded.count) {
                    await loaded.dispose();
                    if (request === generation) throw new Error("Empty document");
                    return;
                }
                deck = loaded;
                await showPage(1);
            } catch {
                if (request !== generation) return;
                status.textContent = "ファイルを開けませんでした。PDF または PPTX を選択してください。";
            }
        }

        expand.onclick = () => {
            if (expandedView.open) {
                expandedView.close();
                return;
            }
            expandedView.append(stage);
            expand.setAttribute("aria-label", "拡大表示を閉じる");
            expand.removeAttribute("aria-haspopup");
            expandedView.showModal();
            expand.focus();
        };
        expandedView.onclose = () => {
            expandedView.before(stage);
            expand.setAttribute("aria-label", "拡大表示");
            expand.setAttribute("aria-haspopup", "dialog");
            if (!expand.hidden) expand.focus();
        };

        previous.onclick = () => void showPage(page - 1);
        next.onclick = () => void showPage(page + 1);
        stage.onkeydown = (event) => {
            if (!deck || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
            event.preventDefault();
            void showPage(page + (event.key === "ArrowLeft" ? -1 : 1));
        };

        if (input) {
            input.onchange = () => {
                const file = input.files?.[0];
                if (file) void load(file);
                input.value = "";
            };
        }

        const source = this.dataset.filePicker !== undefined
            ? new URLSearchParams(location.search).get("src") || this.dataset.src
            : this.dataset.src;
        if (source) {
            const url = URL.canParse(source, location.href) ? new URL(source, location.href) : undefined;
            if (url?.origin === location.origin && /\.(pdf|pptx)$/i.test(url.pathname)) void load(url);
            else status.textContent = "資料の URL を読み込めませんでした。";
        }
    }
}
