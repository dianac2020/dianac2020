import { NextResponse } from "next/server";
import { getMockUploadContentType, readMockUpload } from "@/lib/mock-upload-storage";

function buildFallbackAsset(fileName: string) {
  const lowered = fileName.toLowerCase();

  if (lowered.endsWith(".pdf")) {
    const pdf = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R >>
endobj
4 0 obj
<< /Length 74 >>
stream
BT
/F1 18 Tf
72 760 Td
(Documento mock no disponible localmente.) Tj
ET
endstream
endobj
xref
0 5
0000000000 65535 f 
0000000010 00000 n 
0000000063 00000 n 
0000000122 00000 n 
0000000213 00000 n 
trailer
<< /Root 1 0 R /Size 5 >>
startxref
338
%%EOF`;

    return {
      body: Buffer.from(pdf, "utf8"),
      contentType: "application/pdf",
    };
  }

  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
    <rect width="1200" height="800" fill="#0b1220" />
    <rect x="70" y="70" width="1060" height="660" rx="24" fill="#111827" stroke="#1f2937" />
    <text x="110" y="180" fill="#e5e7eb" font-family="Arial, sans-serif" font-size="42" font-weight="700">
      Documento mock no disponible
    </text>
    <text x="110" y="250" fill="#9ca3af" font-family="Arial, sans-serif" font-size="26">
      Esta URL corresponde a un adjunto heredado sin archivo materializado en el entorno local.
    </text>
    <text x="110" y="320" fill="#38bdf8" font-family="Arial, sans-serif" font-size="24">
      Vuelve a cargar el RUT del asesor para regenerar el archivo real.
    </text>
    <text x="110" y="410" fill="#94a3b8" font-family="Arial, sans-serif" font-size="22">
      ${fileName}
    </text>
  </svg>`;

  return {
    body: Buffer.from(svg, "utf8"),
    contentType: "image/svg+xml",
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string[] }> },
) {
  const { slug } = await params;

  if (!slug || slug.length === 0) {
    return NextResponse.json({ error: "Archivo no encontrado" }, { status: 404 });
  }

  try {
    const file = await readMockUpload(slug);
    const fileName = slug.at(-1) ?? "archivo";

    return new NextResponse(file, {
      status: 200,
      headers: {
        "Content-Type": getMockUploadContentType(fileName),
        "Content-Disposition": `inline; filename="${fileName}"`,
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    });
  } catch {
    const fileName = slug.at(-1) ?? "archivo";
    const fallback = buildFallbackAsset(fileName);

    return new NextResponse(fallback.body, {
      status: 200,
      headers: {
        "Content-Type": fallback.contentType,
        "Content-Disposition": `inline; filename="${fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  }
}
