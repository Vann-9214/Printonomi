/**
 * Page range parser, deduplicator, and centavo-accurate Printonomi pricing calculator.
 */

export interface PageRangeResult {
  pages: number[];
  error: string | null;
}

export function parsePageRange(input: string, totalPages: number): PageRangeResult {
  if (totalPages < 1) {
    return { pages: [], error: "No PDF pages loaded." };
  }
  const trimmed = input.trim();
  if (!trimmed || trimmed.toLowerCase() === "all") {
    return {
      pages: Array.from({ length: totalPages }, (_, i) => i + 1),
      error: null,
    };
  }

  const selected = new Set<number>();
  const tokens = trimmed.split(",").map((part) => part.trim()).filter(Boolean);
  if (tokens.length === 0) {
    return { pages: [], error: "Enter page numbers like 1-5, 6." };
  }

  for (const token of tokens) {
    if (token.includes("-")) {
      const bounds = token.split("-").map((s) => s.trim());
      if (bounds.length !== 2 || !/^\d+$/.test(bounds[0]) || !/^\d+$/.test(bounds[1])) {
        return { pages: [], error: `Invalid page range "${token}". Use format like 1-5.` };
      }
      const start = Number(bounds[0]);
      const end = Number(bounds[1]);
      if (start < 1 || end > totalPages || start > end) {
        return {
          pages: [],
          error: `Range "${token}" is out of bounds (document has ${totalPages} pages).`,
        };
      }
      for (let p = start; p <= end; p++) {
        selected.add(p);
      }
    } else {
      if (!/^\d+$/.test(token)) {
        return { pages: [], error: `Invalid page number "${token}".` };
      }
      const pageNum = Number(token);
      if (pageNum < 1 || pageNum > totalPages) {
        return {
          pages: [],
          error: `Page ${pageNum} is out of bounds (1–${totalPages}).`,
        };
      }
      selected.add(pageNum);
    }
  }

  const pages = Array.from(selected).sort((a, b) => a - b);
  return {
    pages,
    error: pages.length === 0 ? "Select at least one page to print." : null,
  };
}

export interface PriceSummary {
  bwCount: number;
  colorCount: number;
  selectedCount: number;
  bwSubtotal: number;
  colorSubtotal: number;
  perCopyTotal: number;
  totalPrice: number;
  expectedSheets: number;
  coverSheetCount: number;
}

export function computePriceSummary(params: {
  bwPages: number[];
  colorPages: number[];
  copies: number;
  bwRate: number;
  colorRate: number;
  paymentMethod: "cashless" | "coins";
}): PriceSummary {
  const bwSet = new Set(params.bwPages);
  const colorSet = new Set(params.colorPages);
  for (const p of bwSet) {
    if (colorSet.has(p)) {
      colorSet.delete(p);
    }
  }
  const bwCount = bwSet.size;
  const colorCount = colorSet.size;
  const selectedCount = bwCount + colorCount;
  const copies = Math.max(1, Math.min(99, Math.floor(params.copies || 1)));

  const bwCentavos = Math.round(params.bwRate * 100) * bwCount;
  const colorCentavos = Math.round(params.colorRate * 100) * colorCount;
  const perCopyCentavos = bwCentavos + colorCentavos;
  const totalCentavos = perCopyCentavos * copies;

  const coverSheetCount = params.paymentMethod === "cashless" && selectedCount > 0 ? 1 : 0;
  const expectedSheets = selectedCount * copies + coverSheetCount;

  return {
    bwCount,
    colorCount,
    selectedCount,
    bwSubtotal: Number(((bwCentavos * copies) / 100).toFixed(2)),
    colorSubtotal: Number(((colorCentavos * copies) / 100).toFixed(2)),
    perCopyTotal: Number((perCopyCentavos / 100).toFixed(2)),
    totalPrice: Number((totalCentavos / 100).toFixed(2)),
    expectedSheets,
    coverSheetCount,
  };
}

export function formatPhp(amount: number): string {
  return `₱${amount.toFixed(2)}`;
}
