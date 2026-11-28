import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { SystemRole } from "@prisma/client";

export const SESSION_COOKIE_NAME = "pulsehr_session";

export interface SessionPayload {
  userId: string;
  organizationId: string;
  branchId: string | null;
  departmentId: string | null;
  role: SystemRole;
  email: string;
  fullName: string;
}

const DEV_ONLY_SECRET = "dev-only-secret-never-use-in-production-0123456789";

function getSecretKey() {
  const secret = process.env.APP_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    // A guessable signing key lets anyone forge an admin session, so production refuses to run without a real one.
    if (process.env.NODE_ENV === "production") {
      throw new Error("APP_AUTH_SECRET must be set to a random string of at least 32 characters.");
    }
    return new TextEncoder().encode(DEV_ONLY_SECRET);
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  // Resolved outside the try so a missing production secret fails loudly instead of silently logging everyone out.
  const key = getSecretKey();
  try {
    const { payload } = await jwtVerify(token, key);
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}
