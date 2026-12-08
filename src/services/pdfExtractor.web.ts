import * as pdfjs from 'pdfjs-dist';

export interface PdfExtractResult {
  extractedText: string;
  pageCount?: number;
}

/**
 * Web implementation using pdfjs-dist for accurate multi-page PDF text extraction.
 */
export async function extractPdfTextFromBuffer(
  arrayBuffer: ArrayBuffer
): Promise<PdfExtractResult> {
  if (pdfjs.GlobalWorkerOptions) {
    pdfjs.GlobalWorkerOptions.workerSrc = '';
  }

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(arrayBuffer),
    useWorkerFetch: false,
    disableAutoFetch: true,
  });
  const pdf = await loadingTask.promise;
  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    pageTexts.push(`[Page ${pageNum}]\n${strings.join(' ')}`);
  }

  const combined = pageTexts
    .join('\n\n')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    extractedText:
      combined ||
      'PDF loaded, but no selectable text was found (it may be a scanned image PDF).',
    pageCount: pdf.numPages,
  };
}
