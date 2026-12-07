import { inflateRawSync } from "node:zlib";

/**
 * Text of a Word file (.docx), with no dependency: find word/document.xml in the zip's
 * central directory, inflate it, and keep one line per paragraph. Heading 1 becomes "# ",
 * other headings "## ", so the script reader sees the same sections as in Markdown.
 * Google Docs works when downloaded as .docx.
 */
export function docxToText(bytes: Uint8Array): string {
  return documentXmlToText(readZipEntry(bytes, "word/document.xml"));
}

const MAX_XML_BYTES = 64 * 1024 * 1024;

function readZipEntry(bytes: Uint8Array, name: string): string {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // End of central directory: signature 0x06054b50, within the last 64 KB + 22 bytes.
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--)
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  if (eocd < 0) throw new Error("Not a .docx file: no zip directory found.");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let n = 0; n < count && p + 46 <= buf.length; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10);
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const entry = buf.toString("utf8", p + 46, p + 46 + nameLen);
    if (entry === name) {
      if (size === 0xffffffff || local === 0xffffffff) throw new Error("This .docx is saved in the ZIP64 format, which is not read. Save it again from Word or Google Docs.");
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + size);
      if (method === 0) return data.toString("utf8");
      // A script is small: a cap keeps a crafted file from expanding without limit.
      if (method === 8) return inflateRawSync(data, { maxOutputLength: MAX_XML_BYTES }).toString("utf8");
      throw new Error(`Unsupported compression in .docx (method ${method}).`);
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error(`Not a Word document: ${name} is missing.`);
}

const decode = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d))).replace(/&#x([\da-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16))).replace(/&amp;/g, "&");

/** Paragraphs are matched flat: text inside a text box (a nested paragraph) may come out of order, which is fine for a script. */
export function documentXmlToText(xml: string): string {
  const lines: string[] = [];
  for (const m of xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>|<w:p\/>/g)) {
    const para = m[0];
    const style = para.match(/<w:pStyle w:val="([^"]+)"/)?.[1] ?? "";
    const text = decode(
      para
        .replace(/<w:tab\/>/g, "\t")
        .replace(/<w:br\/>/g, "\n")
        .replace(/<w:instrText[\s\S]*?<\/w:instrText>/g, "")
        .match(/<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>|\t|\n/g)
        ?.map((t) => (t.startsWith("<") ? t.replace(/<[^>]+>/g, "") : t))
        .join("") ?? "",
    ).trim();
    if (!text) {
      lines.push("");
      continue;
    }
    const level = /^title$|heading\s*1$/i.test(style) ? 1 : /heading\s*[2-9]$/i.test(style) ? 2 : 0;
    lines.push(level === 1 ? `# ${text}` : level === 2 ? `## ${text}` : text);
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}
