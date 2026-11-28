import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/server/modules/auth/session";
import { DomainError, UnauthorizedError } from "@/server/shared/errors";
import { handleApiError } from "@/server/shared/http";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
// A real bcrypt hash of a random string. Compared against when the email is unknown so
// response time does not reveal which emails have accounts.
const DUMMY_HASH = "$2b$10$bv7y4ooSPIZcUZfJ0YrI2OXChggllCHKY.lEgEH1Ie9dveyiDkmFe";

const loginSchema = z.object({
  email: z.string().email("Enter a valid work email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password } = loginSchema.parse(body);

    const employee = await prisma.employee.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!employee || !employee.passwordHash) {
      await bcrypt.compare(password, DUMMY_HASH);
      throw new UnauthorizedError("Invalid email or password");
    }

    if (employee.lockedUntil && employee.lockedUntil.getTime() > Date.now()) {
      const minutes = Math.max(1, Math.ceil((employee.lockedUntil.getTime() - Date.now()) / 60000));
      throw new DomainError(
        `Too many failed sign-in attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
        "RATE_LIMITED",
        429
      );
    }

    const isValid = await bcrypt.compare(password, employee.passwordHash);
    if (!isValid) {
      const updated = await prisma.employee.update({
        where: { id: employee.id },
        data: { failedLoginCount: { increment: 1 } },
        select: { failedLoginCount: true },
      });
      if (updated.failedLoginCount >= MAX_FAILED_ATTEMPTS) {
        await prisma.employee.update({
          where: { id: employee.id },
          data: { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60 * 1000) },
        });
      }
      throw new UnauthorizedError("Invalid email or password");
    }

    // Status is checked after the password so an inactive account's existence is not revealed to guessers.
    if (employee.status === "TERMINATED" || employee.status === "SUSPENDED") {
      throw new UnauthorizedError("Your account is inactive. Contact HR.");
    }

    await prisma.employee.update({
      where: { id: employee.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
    });

    const token = await signSessionToken({
      userId: employee.id,
      organizationId: employee.organizationId,
      branchId: employee.branchId,
      departmentId: employee.departmentId,
      role: employee.role,
      email: employee.email,
      fullName: `${employee.firstName} ${employee.lastName}`,
    });

    const response = NextResponse.json({
      ok: true,
      data: {
        userId: employee.id,
        fullName: `${employee.firstName} ${employee.lastName}`,
        role: employee.role,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
