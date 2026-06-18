'use server'

import prisma from "@/lib/prisma";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { compare } from "bcryptjs";
import { hash } from "bcryptjs";
import crypto from "node:crypto";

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

function verifyJwt(token: string): JwtPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [headerPart, payloadPart, signature] = parts;
  const data = `${headerPart}.${payloadPart}`;
  const expectedSignature = crypto
    .createHmac("sha256", getJwtSecret())
    .update(data)
    .digest("base64url");

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSignature);
  if (sigBuf.length !== expectedBuf.length) return null;
  const sigOk = crypto.timingSafeEqual(sigBuf, expectedBuf);
  if (!sigOk) return null;

  const payloadJson = Buffer.from(payloadPart, "base64url").toString("utf8");
  const payload = JSON.parse(payloadJson) as JwtPayload;
  if (!payload?.sub || !payload?.exp) return null;
  if (payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload;
}

export async function login(formData: FormData) {
  const email = (formData.get('email') as string | null)?.trim().toLowerCase();
  const password = (formData.get('password') as string | null)?.trim();

  if (!email || !password) {
    return { success: false as const, error: "Email y contraseña requeridos" };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return { success: false as const, error: "Credenciales inválidas" };
    }

    const passwordsMatch = await compare(password, user.password);

    if (!passwordsMatch) {
      return { success: false as const, error: "Credenciales inválidas" };
    }

    const cookieStore = await cookies();
    const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7;
    const token = signJwt({ sub: user.id, exp });
    cookieStore.set('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    });

    const redirectTo = user.role === "CLIENTE" ? "/b2c" : "/overview";
    return { success: true as const, redirectTo };
  } catch (error) {
    console.error("Error en login", error);
    return {
      success: false as const,
      error: "No se pudo iniciar sesión. Verifique DATABASE_URL y JWT_SECRET en producción.",
    };
  }
}

export async function registerClient(formData: FormData) {
  const cc = (formData.get("cc") as string | null)?.trim();
  const fullName = (formData.get("fullName") as string | null)?.trim();
  const phone = (formData.get("phone") as string | null)?.trim() || null;
  const email = (formData.get("email") as string | null)?.trim().toLowerCase();
  const password = (formData.get("password") as string | null)?.trim();

  if (!cc || !fullName || !email || !password) {
    return { success: false as const, error: "Complete los campos requeridos" };
  }

  if (password.length < 6) {
    return { success: false as const, error: "La contraseña debe tener al menos 6 caracteres" };
  }

  try {
    const emailExists = await prisma.user.findUnique({ where: { email } });
    if (emailExists) {
      return { success: false as const, error: "Ya existe una cuenta con ese correo" };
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

    const cookieStore = await cookies();
    const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7;
    const token = signJwt({ sub: result.user.id, exp });
    cookieStore.set("auth_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });

    return { success: true as const, redirectTo: "/b2c" };
  } catch (error) {
    console.error("Error en registro de cliente", error);
    return {
      success: false as const,
      error: "No se pudo crear la cuenta. Verifique DATABASE_URL y JWT_SECRET en producción.",
    };
  }
}

export async function logout() {
  const cookieStore = await cookies();
  cookieStore.delete('auth_token');
  redirect('/login');
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (!token) return null;

  try {
    const payload = verifyJwt(token);
    if (!payload) return null;
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
    });
    return user;
  } catch (error) {
    console.error("Error obteniendo usuario actual", error);
    return null;
  }
}
