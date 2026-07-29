import { jsPDF } from "jspdf";

type ContractLogo = {
  dataUrl: string;
  format: "PNG" | "JPEG";
  ratio: number;
};

async function loadContractLogo(): Promise<ContractLogo | null> {
  const candidates = [
    { src: "/img/Logo_Real.jpeg", format: "JPEG" as const },
    { src: "/img/Logo_Real.jpg", format: "JPEG" as const },
    { src: "/img/Logo_Real.png", format: "PNG" as const },
  ];

  for (const candidate of candidates) {
    try {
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
}) {
  const signedAt = input.signedAtLabel.trim() || "Pendiente de registro";
  const ip = input.ipLabel.trim() || "IP no disponible";
  const method = input.methodLabel.trim() || "OTP Digital";

  return `\n\nCERTIFICADO DE FIRMA DIGITAL\n\nFecha y hora de la firma: ${signedAt}\nIP registrada: ${ip}\nMétodo de validación: ${method}`;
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

