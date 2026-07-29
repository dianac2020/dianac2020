import { jsPDF } from "jspdf";

type ContractLogo = {
  dataUrl: string;
  format: "PNG" | "JPEG";
  ratio: number;
};

function getPngRatio(buffer: Uint8Array) {
  if (buffer.length < 24) return null;
  const signature = buffer.slice(0, 8);
  const expected = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  for (let i = 0; i < expected.length; i += 1) {
    if (signature[i] !== expected[i]) return null;
  }
  const width = (buffer[16] << 24) | (buffer[17] << 16) | (buffer[18] << 8) | buffer[19];
  const height = (buffer[20] << 24) | (buffer[21] << 16) | (buffer[22] << 8) | buffer[23];
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  return height / width;
}

function getJpegRatio(buffer: Uint8Array) {
  if (buffer.length < 4) return null;
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;

  let offset = 2;
  while (offset + 4 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    let marker = buffer[offset + 1];
    while (marker === 0xff) {
      offset += 1;
      marker = buffer[offset + 1];
    }

    const isSOF =
      marker === 0xc0 ||
      marker === 0xc1 ||
      marker === 0xc2 ||
      marker === 0xc3 ||
      marker === 0xc5 ||
      marker === 0xc6 ||
      marker === 0xc7 ||
      marker === 0xc9 ||
      marker === 0xca ||
      marker === 0xcb ||
      marker === 0xcd ||
      marker === 0xce ||
      marker === 0xcf;

    if (isSOF) {
      if (offset + 8 >= buffer.length) return null;
      const height = (buffer[offset + 5] << 8) | buffer[offset + 6];
      const width = (buffer[offset + 7] << 8) | buffer[offset + 8];
      if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
      return height / width;
    }

    if (marker === 0xd9 || marker === 0xda) {
      break;
    }

    const segmentLength = (buffer[offset + 2] << 8) | buffer[offset + 3];
    if (!Number.isFinite(segmentLength) || segmentLength <= 2) return null;
    offset += 2 + segmentLength;
  }

  return null;
}

async function loadContractLogo(): Promise<ContractLogo | null> {
  const candidates = [
    { src: "/img/Logo_Real.jpeg", format: "JPEG" as const },
    { src: "/img/Logo_Real.jpg", format: "JPEG" as const },
    { src: "/img/Logo_Real.png", format: "PNG" as const },
  ];

  for (const candidate of candidates) {
    try {
      if (typeof window === "undefined") {
        const fs = await import("node:fs/promises");
        const path = await import("node:path");
        const filePath = path.join(process.cwd(), "public", candidate.src.replace(/^\//, ""));
        const file = await fs.readFile(filePath);
        const bytes = new Uint8Array(file);
        const ratio = candidate.format === "PNG" ? getPngRatio(bytes) : getJpegRatio(bytes);
        if (!ratio || !Number.isFinite(ratio) || ratio <= 0) {
          continue;
        }
        const mime = candidate.format === "PNG" ? "image/png" : "image/jpeg";
        const dataUrl = `data:${mime};base64,${file.toString("base64")}`;

        return {
          dataUrl,
          format: candidate.format,
          ratio,
        };
      }

      const response = await fetch(candidate.src);
      if (!response.ok) {
        continue;
      }

      const blob = await response.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("No se pudo leer el logo"));
        reader.readAsDataURL(blob);
      });

      if (!dataUrl) {
        continue;
      }

      const img = new Image();
      img.src = dataUrl;
      await img.decode();
      const ratio = img.width > 0 ? img.height / img.width : 0;

      if (!Number.isFinite(ratio) || ratio <= 0) {
        continue;
      }

      return {
        dataUrl,
        format: candidate.format,
        ratio,
      };
    } catch {
      continue;
    }
  }

  return null;
}

export function buildDigitalSignatureCertificateSection(input: {
  signedAtLabel: string;
  ipLabel: string;
  methodLabel: string;
  businessName?: string;
  nit?: string;
  legalRepresentative?: string;
  redescuentoLabel?: string;
  legend?: string;
}) {
  const signedAt = input.signedAtLabel.trim() || "Pendiente de registro";
  const ip = input.ipLabel.trim() || "IP no disponible";
  const method = input.methodLabel.trim() || "OTP Digital";
  const businessName = (input.businessName ?? "").trim();
  const nit = (input.nit ?? "").trim();
  const legalRepresentative = (input.legalRepresentative ?? "").trim();
  const redescuento = (input.redescuentoLabel ?? "").trim();
  const legend = (input.legend ?? "").trim() || "Contrato firmado digitalmente vía OTP - Evidencia Electrónica Válida";

  const extraLines: string[] = [];
  if (businessName) extraLines.push(`Razón Social: ${businessName}`);
  if (nit) extraLines.push(`NIT: ${nit}`);
  if (legalRepresentative) extraLines.push(`Representante Legal: ${legalRepresentative}`);
  if (redescuento) extraLines.push(`Tasa de redescuento: ${redescuento}`);

  const details = extraLines.length > 0 ? `\n${extraLines.join("\n")}` : "";

  return `\n\nCERTIFICADO DE FIRMA DIGITAL\n${details}\n\nFecha y hora de la firma: ${signedAt}\nIP registrada: ${ip}\nMétodo de validación: ${method}\n\n${legend}`;
}

export async function buildContractPdfDoc(contractText: string) {
  const doc = new jsPDF({ orientation: "p", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 20;
  const marginTop = 25;
  const marginBottom = 25;
  const maxWidth = 170;
  const titleY = 50;

  const logo = await loadContractLogo();
  if (logo) {
    const logoWidth = 25;
    const logoHeight = logoWidth * logo.ratio;
    const logoY = 15;
    doc.addImage(logo.dataUrl, logo.format, marginX, logoY, logoWidth, logoHeight);
  }

  const contractLines = contractText.split("\n").map((line) => line.replace(/\r/g, ""));
  const firstNonEmptyIndex = contractLines.findIndex((line) => Boolean(line.trim()));
  const title = firstNonEmptyIndex >= 0 ? contractLines[firstNonEmptyIndex].trim() : "Contrato de Corresponsabilidad";
  const body = firstNonEmptyIndex >= 0 ? contractLines.slice(firstNonEmptyIndex + 1) : contractLines;
  while (body.length > 0 && !body[0]?.trim()) {
    body.shift();
  }

  let y = titleY;

  doc.setFont("times", "bold");
  doc.setFontSize(14);
  doc.text(title, pageWidth / 2, y, { align: "center" });
  y += 12;

  doc.setFont("times", "normal");
  doc.setFontSize(11);

  const lineHeight = 5.6;
  const paragraphGap = 3.6;
  const ensureSpace = (height: number) => {
    if (y + height <= pageHeight - marginBottom) {
      return;
    }
    doc.addPage();
    y = marginTop;
  };

  for (const rawLine of body) {
    if (!rawLine.trim()) {
      ensureSpace(paragraphGap);
      y += paragraphGap;
      continue;
    }

    const wrapped = doc.splitTextToSize(rawLine, maxWidth) as string[];
    for (const piece of wrapped) {
      ensureSpace(lineHeight);
      doc.text(piece, marginX, y, { align: "justify", maxWidth });
      y += lineHeight;
    }
  }

  return doc;
}

