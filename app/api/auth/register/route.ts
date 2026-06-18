import prisma from "@/lib/prisma";
import { hash } from "bcryptjs";
import crypto from "node:crypto";
import { NextResponse } from "next/server";

type JwtPayload = {
  sub: string;
  exp: number;
};

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET no está configurado");
  }
  return secret;
}

function base64UrlJson(value: unknown) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function signJwt(payload: JwtPayload) {
  const header = { alg: "HS256", typ: "JWT" };
  const headerPart = base64UrlJson(header);
  const payloadPart = base64UrlJson(payload);
  const data = `${headerPart}.${payloadPart}`;
  const signature = crypto
    .createHmac("sha256", getJwtSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${signature}`;
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const formData = await request.formData();
    const cc = (formData.get("cc") as string | null)?.trim();
    const fullName = (formData.get("fullName") as string | null)?.trim();
    const phone = (formData.get("phone") as string | null)?.trim() || null;
    const email = (formData.get("email") as string | null)?.trim().toLowerCase();
    const password = (formData.get("password") as string | null)?.trim();
    const wantsJson = request.headers.get("x-mt-json") === "1";

    if (!cc || !fullName || !email || !password) {
      if (wantsJson) {
        return NextResponse.json(
          { success: false, error: "Complete los campos requeridos" },
          { status: 400 },
        );
      }
      return NextResponse.redirect(new URL("/register?error=missing", request.url), 303);
    }

    if (password.length < 6) {
      if (wantsJson) {
        return NextResponse.json(
          { success: false, error: "La contraseña debe tener al menos 6 caracteres" },
          { status: 400 },
        );
      }
      return NextResponse.redirect(new URL("/register?error=weak", request.url), 303);
    }

    const emailExists = await prisma.user.findUnique({ where: { email } });
    if (emailExists) {
      if (wantsJson) {
        return NextResponse.json(
          { success: false, error: "Ya existe una cuenta con ese correo" },
          { status: 409 },
        );
      }
      return NextResponse.redirect(new URL("/register?error=exists", request.url), 303);
    }

    const hashed = await hash(password, 10);

    const result = await prisma.$transaction(async (tx) => {
      const client = await tx.client.upsert({
        where: { cc },
        update: { fullName, phone, email },
        create: { cc, fullName, phone, email },
      });

      const user = await tx.user.create({
        data: {
          email,
          name: fullName,
          role: "CLIENTE",
          password: hashed,
          clientId: client.id,
        },
      });

      return { user };
    });

    const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7;
    const token = signJwt({ sub: result.user.id, exp });
    const redirectTo = "/b2c";

    if (wantsJson) {
      const res = NextResponse.json({ success: true, redirectTo });
      res.cookies.set("auth_token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 24 * 7,
        path: "/",
      });
      return res;
    }

    const res = NextResponse.redirect(new URL(redirectTo, request.url), 303);
    res.cookies.set("auth_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });
    return res;
  } catch (error) {
    console.error("Error en /api/auth/register", error);
    const wantsJson = request.headers.get("x-mt-json") === "1";
    if (wantsJson) {
      return NextResponse.json(
        { success: false, error: "Error interno al crear la cuenta" },
        { status: 500 },
      );
    }
    return NextResponse.redirect(new URL("/register?error=server", request.url), 303);
  }
}

