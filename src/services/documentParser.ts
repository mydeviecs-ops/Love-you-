import { UploadedDocument } from '../types/app';

export interface ParsedDocumentResult {
  extractedText: string;
  pageCount?: number;
  wordCount: number;
}

/**
 * Extracts text from PDF, DOCX, DOC, and TXT/MD files so Hasi can read
 * and answer questions accurately from user-uploaded documents.
 */
export async function parseDocumentBytes(
  fileName: string,
  mimeType: string,
  arrayBuffer: ArrayBuffer
): Promise<ParsedDocumentResult> {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  if (
    ext === 'txt' ||
    ext === 'md' ||
    ext === 'csv' ||
    ext === 'json' ||
    mimeType.startsWith('text/')
  ) {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(arrayBuffer);
    const cleaned = normalizeWhitespace(text);
    return {
      extractedText: cleaned,
      wordCount: countWords(cleaned),
    };
  }

  if (ext === 'pdf' || mimeType === 'application/pdf') {
    return await extractPdfText(arrayBuffer);
  }

  if (
    ext === 'docx' ||
    mimeType ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return await extractDocxText(arrayBuffer);
  }

  if (ext === 'doc' || mimeType === 'application/msword') {
    const extracted = extractLegacyDocText(arrayBuffer);
    return {
      extractedText: extracted,
      wordCount: countWords(extracted),
    };
  }

  // Fallback UTF-8 decode for unknown text-like docs
  const fallback = normalizeWhitespace(
    new TextDecoder('utf-8', { fatal: false }).decode(arrayBuffer)
  );
  return {
    extractedText: fallback,
    wordCount: countWords(fallback),
  };
}

async function extractPdfText(
  arrayBuffer: ArrayBuffer
): Promise<ParsedDocumentResult> {
  try {
    const pdfjs = await import('pdfjs-dist');
    // Disable external worker requirement so PDF extraction works reliably offline & in Metro Web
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

    const combined = normalizeWhitespace(pageTexts.join('\n\n'));
    return {
      extractedText:
        combined ||
        'PDF loaded, but no selectable text was found (it may be a scanned image PDF).',
      pageCount: pdf.numPages,
      wordCount: countWords(combined),
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'PDF parsing error';
    throw new Error(`Could not extract text from PDF: ${reason}`);
  }
}

async function extractDocxText(
  arrayBuffer: ArrayBuffer
): Promise<ParsedDocumentResult> {
  try {
    const mammoth = await import('mammoth');
    const result = await mammoth.extractRawText({ arrayBuffer });
    const cleaned = normalizeWhitespace(result.value || '');
    return {
      extractedText: cleaned || 'DOCX file is empty.',
      wordCount: countWords(cleaned),
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'DOCX parsing error';
    throw new Error(`Could not extract text from DOCX: ${reason}`);
  }
}

/**
 * Extracts readable ASCII and UTF-16LE text segments from legacy binary .doc files.
 */
function extractLegacyDocText(arrayBuffer: ArrayBuffer): string {
  const bytes = new Uint8Array(arrayBuffer);
  const runs: string[] = [];
  let current = '';

  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if ((b >= 32 && b <= 126) || b === 10 || b === 13 || b === 9) {
      current += String.fromCharCode(b);
    } else {
      if (current.trim().length >= 16) {
        runs.push(current.trim());
      }
      current = '';
    }
  }
  if (current.trim().length >= 16) {
    runs.push(current.trim());
  }

  const cleaned = normalizeWhitespace(runs.join('\n'));
  return (
    cleaned ||
    'Legacy binary .doc file detected, but readable text could not be extracted. Try saving as .docx, .pdf, or .txt.'
  );
}

/**
 * Builds grounded context from selected uploaded documents for accurate Q&A.
 * Includes full text for compact docs or top query-relevant passages for large docs.
 */
export function buildDocumentContextForQuery(
  documents: UploadedDocument[],
  query: string,
  maxChars = 24000
): string {
  const activeDocs = documents.filter((d) => d.selectedForQA);
  if (activeDocs.length === 0) return '';

  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9\u0900-\u097f]+/)
    .filter((t) => t.length >= 3);

  const perDocBudget = Math.floor(maxChars / activeDocs.length);
  const blocks: string[] = [];

  for (const doc of activeDocs) {
    const header = `=== DOCUMENT: ${doc.name} (${doc.extension.toUpperCase()}, ${doc.wordCount} words) ===`;
    const text = doc.extractedText.trim();

    if (text.length <= perDocBudget) {
      blocks.push(`${header}\n${text}`);
      continue;
    }

    // Split into chunks and score by keyword relevance, always keeping intro chunk
    const chunks = chunkText(text, 1200, 150);
    const scored = chunks.map((chunk, index) => {
      const lower = chunk.toLowerCase();
      let score = index === 0 ? 5 : 0;
      for (const term of terms) {
        if (lower.includes(term)) score += 3;
      }
      return { chunk, index, score };
    });

    scored.sort((a, b) => b.score - a.score || a.index - b.index);
    const chosen: Array<{ chunk: string; index: number }> = [];
    let used = 0;

    for (const item of scored) {
      if (used + item.chunk.length > perDocBudget) continue;
      chosen.push(item);
      used += item.chunk.length;
    }

    chosen.sort((a, b) => a.index - b.index);
    blocks.push(
      `${header}\n[Relevant excerpts]\n${chosen.map((c) => c.chunk).join('\n...\n')}`
    );
  }

  return blocks.join('\n\n');
}

function chunkText(text: string, size: number, overlap: number): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(text.length, start + size);
    chunks.push(text.slice(start, end));
    if (end >= text.length) break;
    start = end - overlap;
  }
  return chunks;
}

function normalizeWhitespace(input: string): string {
  return input
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function countWords(input: string): number {
  const trimmed = input.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
