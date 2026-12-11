declare module "pptx-browser" {
  export class PptxRenderer {
    readonly slideCount: number;
    load(source: ArrayBuffer): Promise<void>;
    renderSlide(
      index: number,
      canvas: HTMLCanvasElement,
      width?: number,
    ): Promise<void>;
    destroy(): void;
  }
}
