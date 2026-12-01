export const GlobalWorkerOptions: { workerSrc: string };

export const PasswordResponses: {
  NEED_PASSWORD: number;
  INCORRECT_PASSWORD: number;
};

export interface PDFPageViewport {
  width: number;
  height: number;
}

export interface PDFRenderTask {
  promise: Promise<void>;
  cancel(): void;
}

export interface PDFPageProxy {
  getViewport(params: { scale: number; rotation?: number }): PDFPageViewport;
  render(params: {
    canvasContext: CanvasRenderingContext2D;
    viewport: PDFPageViewport;
    background?: string;
  }): PDFRenderTask;
  cleanup(): void;
}

export interface PDFDocumentProxy {
  numPages: number;
  getPage(pageNumber: number): Promise<PDFPageProxy>;
  destroy(): Promise<void>;
}

export interface PDFDocumentLoadingTask {
  promise: Promise<PDFDocumentProxy>;
  destroy(): Promise<void>;
}

export function getDocument(src: {
  data: Uint8Array;
  password?: string;
  isEvalSupported?: boolean;
}): PDFDocumentLoadingTask;
