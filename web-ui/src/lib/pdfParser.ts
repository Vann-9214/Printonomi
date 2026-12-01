/**
 * 100% offline client-side PDF parser & thumbnail renderer using locally bundled pdfjs-dist worker.
 * Zero CDN fetches (Raspberry Pi offline-first compliant).
 */

import * as pdfjsLib from "pdfjs-dist";
import type { PDFDocumentProxy } from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

export interface ParsedPdfDocument {
  filename: string;
  sizeBytes: number;
  totalPages: number;
  proxy: PDFDocumentProxy | null;
  isSyntheticSample?: boolean;
}

export async function parsePdfFile(file: File, maxUploadMb: number): Promise<ParsedPdfDocument> {
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    throw new Error("Only PDF (.pdf) files are supported. Please select a valid PDF.");
  }
  if (file.size === 0) {
    throw new Error("This file is empty (0 bytes). Please choose a valid PDF document.");
  }
  if (file.size > maxUploadMb * 1024 * 1024) {
    throw new Error(`File exceeds the ${maxUploadMb} MB size limit.`);
  }

  const buffer = await file.arrayBuffer();
  const header = new Uint8Array(buffer.slice(0, 5));
  const magic = String.fromCharCode(...header);
  if (magic !== "%PDF-") {
    throw new Error("Invalid PDF signature: the selected file is not a genuine PDF.");
  }

  try {
    const loadingTask = pdfjsLib.getDocument({ data: buffer });
    const proxy = await loadingTask.promise;
    if (proxy.numPages < 1 || proxy.numPages > 1000) {
      throw new Error("PDF must contain between 1 and 1000 pages.");
    }
    return {
      filename: file.name,
      sizeBytes: file.size,
      totalPages: proxy.numPages,
      proxy,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("password")) {
      throw new Error("Password-protected PDFs cannot be printed. Please unlock it first.");
    }
    throw new Error(`Could not parse PDF: ${msg}`);
  }
}

export async function renderPdfPageToCanvas(
  proxy: PDFDocumentProxy,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  targetWidth = 220,
): Promise<void> {
  const page = await proxy.getPage(pageNumber);
  const unscaled = page.getViewport({ scale: 1 });
  const scale = targetWidth / unscaled.width;
  const viewport = page.getViewport({ scale });

  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  await page.render({ canvasContext: ctx, viewport }).promise;
}

/**
 * Generates a realistic 6-page sample document metadata for Cloud Portfolio Demo mode
 * so portfolio visitors can test Print Studio with 1 click without searching for a PDF.
 */
export function createPortfolioSamplePdf(): ParsedPdfDocument {
  return {
    filename: "Thesis_Chapter1_Final.pdf",
    sizeBytes: 1_420_000,
    totalPages: 6,
    proxy: null,
    isSyntheticSample: true,
  };
}
