import prisma from "@/lib/prisma";
import { compare } from "bcryptjs";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { isAdvisorRole } from "@/lib/role-access";
import type { User } from "@prisma/client";

const SUPERVISOR_CONTRACT_EMAIL = "supervisor.contrato@appmototool.com";
const LEGACY_SUPERVISOR_EMAIL = "visitas.alcanos@appmototool.com";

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

async function findUserByEmail(email: string): Promise<User | null> {
  const normalizedEmail = email.trim();
  if (!normalizedEmail) return null;

  const direct = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (direct) return direct;

  const rows = await prisma.$queryRaw<User[]>`
    SELECT * FROM "User"
    WHERE lower("email") = lower(${normalizedEmail})
    LIMIT 1
  `;
  return rows[0] ?? null;
}

function getPostLoginRedirect(role: string) {
  if (role === "CLIENTE") {
    return process.env.NODE_ENV === "production" ? "/overview" : "/b2c";
  }

  if (role === "OFICIAL_CUMPLIMIENTO") {
    return "/overview";
  }

  if (role === "ALIADO_AVANTI") {
    return "/avanti/dashboard";
  }

  if (role === "GESTOR_FINANCIERO") {
    return "/contracts";
  }

  if (isAdvisorRole(role)) {
    return "/overview";
  }

  return "/overview";
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const formData = await request.formData();
    const email = (formData.get("email") as string | null)?.trim().toLowerCase();
    const password = (formData.get("password") as string | null)?.trim();
    const wantsJson = request.headers.get("x-mt-json") === "1";

    if (!email || !password) {
      if (wantsJson) {
        return NextResponse.json(
          { success: false, error: "Email y contraseña requeridos" },
          { status: 400 },
        );
      }
      return NextResponse.redirect(new URL("/login?error=missing", request.url), 303);
    }

    const user =
      (await findUserByEmail(email)) ??
      (email === SUPERVISOR_CONTRACT_EMAIL
        ? await findUserByEmail(LEGACY_SUPERVISOR_EMAIL)
        : null);
    if (!user) {
      if (wantsJson) {
        return NextResponse.json(
          { success: false, error: "Credenciales inválidas" },
          { status: 401 },
        );
      }
      return NextResponse.redirect(new URL("/login?error=invalid", request.url), 303);
    }

    const passwordsMatch = await compare(password, user.password);
    if (!passwordsMatch) {
      if (wantsJson) {
        return NextResponse.json(
          { success: false, error: "Credenciales inválidas" },
          { status: 401 },
        );
      }
      return NextResponse.redirect(new URL("/login?error=invalid", request.url), 303);
    }

    const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7;
    const token = signJwt({ sub: user.id, exp });
    const redirectTo = getPostLoginRedirect(user.role);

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
  } catch {
    const wantsJson = request.headers.get("x-mt-json") === "1";
    if (wantsJson) {
      return NextResponse.json(
        { success: false, error: "Error interno al iniciar sesión" },
        { status: 500 },
      );
    }
    return NextResponse.redirect(new URL("/login?error=server", request.url), 303);
  }
}

