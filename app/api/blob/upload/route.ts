import { NextResponse } from "next/server";

export async function POST(request: Request): Promise<NextResponse> {
  return NextResponse.json(
    {
      error:
        "Uploads con Vercel Blob no están disponibles en este entorno. Configura la dependencia @vercel/blob o integra S3.",
    },
    { status: 501 },
  );
}
