import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { SystemRole } from "@prisma/client";

export const SESSION_COOKIE_NAME = "ripplesync_session";

export interface SessionPayload {
  userId: string;
  organizationId: string;
  branchId: string | null;
  departmentId: string | null;
  role: SystemRole;
  email: string;
  fullName: string;
}

function getSecretKey() {
  const secret = process.env.APP_AUTH_SECRET || "dev-fallback-secret-change-in-production-32chars";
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
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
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
