export interface PdfExtractResult {
  extractedText: string;
  pageCount?: number;
}

/**
 * Hermes-compatible pure TypeScript PDF text extractor for Android & iOS.
 * Extracts text operators (Tj / TJ) from uncompressed PDF streams and
 * decompresses FlateDecode streams when DecompressionStream is supported.
 */
export async function extractPdfTextFromBuffer(
  arrayBuffer: ArrayBuffer
): Promise<PdfExtractResult> {
  const bytes = new Uint8Array(arrayBuffer);
  const latin1 = bytesToLatin1(bytes);

  const pageMatches = latin1.match(/\/Type\s*\/Page\b/g);
  const pageCount = pageMatches ? pageMatches.length : undefined;

  const chunks: string[] = [];

  // Extract direct uncompressed text operators first
  extractTextOperators(latin1, chunks);

  // Attempt FlateDecode stream decompression if DecompressionStream is available
  if (typeof DecompressionStream !== 'undefined') {
    const streamRegex = /stream[\r\n]+([\s\S]*?)[\r\n]*endstream/g;
    let match: RegExpExecArray | null;
    while ((match = streamRegex.exec(latin1)) !== null) {
      const bodyStr = match[1];
      if (!bodyStr || bodyStr.length < 6) continue;
      try {
        const streamBytes = latin1ToBytes(bodyStr);
        const decompressed = await inflateZlib(streamBytes);
        if (decompressed) {
          extractTextOperators(decompressed, chunks);
        }
      } catch {
        // Non-deflate or binary image stream — skip safely
      }
    }
  }

  const combined = chunks
    .join(' ')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    extractedText:
      combined ||
      'PDF loaded on mobile. If text is compressed or scanned, open it in Scan or upload a .txt/.docx version for full extraction.',
    pageCount,
  };
}

function extractTextOperators(source: string, out: string[]): void {
  // Match BT ... ET text blocks and extract literal (...) strings
  const btRegex = /BT[\s\S]*?ET/g;
  let btMatch: RegExpExecArray | null;
  while ((btMatch = btRegex.exec(source)) !== null) {
    const block = btMatch[0];
    const strRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(?:Tj|')/g;
    let strMatch: RegExpExecArray | null;
    while ((strMatch = strRegex.exec(block)) !== null) {
      const decoded = unescapePdfString(strMatch[1]).trim();
      if (decoded) out.push(decoded);
    }

    const tjArrayRegex = /\[([^\]]+)\]\s*TJ/g;
    let arrMatch: RegExpExecArray | null;
    while ((arrMatch = tjArrayRegex.exec(block)) !== null) {
      const inner = arrMatch[1];
      const partRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
      let pMatch: RegExpExecArray | null;
      let joined = '';
      while ((pMatch = partRegex.exec(inner)) !== null) {
        joined += unescapePdfString(pMatch[1]);
      }
      if (joined.trim()) out.push(joined.trim());
    }
  }
}

function unescapePdfString(s: string): string {
  return s
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

async function inflateZlib(data: Uint8Array): Promise<string | null> {
  const ds = new DecompressionStream('deflate');
  const stream = new Blob([data as unknown as BlobPart])
    .stream()
    .pipeThrough(ds);
  const buffer = await new Response(stream).arrayBuffer();
  return new TextDecoder('latin1').decode(buffer);
}

function bytesToLatin1(bytes: Uint8Array): string {
  let out = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return out;
}

function latin1ToBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}
