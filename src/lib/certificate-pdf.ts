export interface CertificateOverlayData {
  artworkUrl: string;
  name: string;
  scores: number[];
  date: string;
}

const SCORE_TOPS = [0.685, 0.711, 0.737] as const;
const TEXT_COLOR = "#5a3416";

/** Load image from a same-origin or fetchable URL via Blob so canvas export stays untainted. */
async function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Nie udało się pobrać grafiki certyfikatu (${res.status}).`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Nie udało się wczytać grafiki certyfikatu."));
      img.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** Package raw JPEG bytes into a valid single-page PDF 1.4 Blob locally in the browser. */
export function buildPdfFromJpeg(jpegBytes: Uint8Array, imgW: number, imgH: number): Blob {
  const pageW = 841.89;
  const pageH = Number(((pageW * imgH) / imgW).toFixed(2));

  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    offset += bytes.length;
  };
  const pushStr = (text: string) => pushBytes(enc.encode(text));

  pushStr("%PDF-1.4\n");
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const offsets: number[] = [];
  const startObj = (id: number) => {
    offsets[id] = offset;
    pushStr(`${id} 0 obj\n`);
  };
  const endObj = () => {
    pushStr("\nendobj\n");
  };

  startObj(1);
  pushStr("<< /Type /Catalog /Pages 2 0 R >>");
  endObj();

  startObj(2);
  pushStr("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  endObj();

  startObj(3);
  pushStr(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,
  );
  endObj();

  startObj(4);
  pushStr(
    `<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
  );
  pushBytes(jpegBytes);
  pushStr("\nendstream");
  endObj();

  const contentStream = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im0 Do Q`;
  startObj(5);
  pushStr(`<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream`);
  endObj();

  const xrefOffset = offset;
  const objCount = 6;
  pushStr(`xref\n0 ${objCount}\n`);
  pushStr("0000000000 65535 f \n");
  for (let id = 1; id < objCount; id++) {
    const offStr = String(offsets[id] ?? 0).padStart(10, "0");
    pushStr(`${offStr} 00000 n \n`);
  }

  pushStr(`trailer\n<< /Size ${objCount} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const combined = new Uint8Array(new ArrayBuffer(offset));
  let pos = 0;
  for (const chunk of chunks) {
    combined.set(chunk, pos);
    pos += chunk.length;
  }

  return new Blob([combined.buffer], { type: "application/pdf" });
}

/** Render certificate artwork with browser-local text overlays and return a downloadable PDF Blob. */
export async function generateFilledCertificatePdf(data: CertificateOverlayData): Promise<Blob> {
  try {
    await Promise.all([
      document.fonts.load('italic 500 48px "Fraunces"'),
      document.fonts.load('500 24px "Work Sans"'),
      document.fonts.ready,
    ]);
  } catch {
    // Proceed with fallback serif/sans fonts if font readiness check fails
  }

  const img = await loadImageFromUrl(data.artworkUrl);
  const width = img.naturalWidth || 2730;
  const height = img.naturalHeight || 1820;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Brak obsługi płótna Canvas w przeglądarce.");
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  ctx.fillStyle = TEXT_COLOR;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  const trimmedName = data.name.trim();
  if (trimmedName) {
    const nameFontSize = width * 0.032;
    ctx.font = `italic 500 ${nameFontSize}px "Fraunces", Georgia, serif`;
    ctx.fillText(
      trimmedName,
      width * 0.5,
      height * 0.558 + nameFontSize * 0.14,
      width * 0.62,
    );
  }

  const smallFontSize = width * 0.015;
  ctx.font = `500 ${smallFontSize}px "Work Sans", system-ui, sans-serif`;

  for (let i = 0; i < SCORE_TOPS.length; i++) {
    const topRatio = SCORE_TOPS[i] ?? 0.685;
    const score = data.scores[i] ?? 0;
    ctx.fillText(
      `${score}%`,
      width * 0.285,
      height * topRatio + smallFontSize * 0.14,
    );
  }

  ctx.fillText(
    data.date,
    width * 0.46,
    height * 0.713 + smallFontSize * 0.14,
  );

  const jpegBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Nie udało się wygenerować obrazu certyfikatu."));
      },
      "image/jpeg",
      0.94,
    );
  });

  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
  return buildPdfFromJpeg(jpegBytes, width, height);
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
