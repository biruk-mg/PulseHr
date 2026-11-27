import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/server/modules/auth/session";
import { UnauthorizedError } from "@/server/shared/errors";
import { handleApiError } from "@/server/shared/http";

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
      throw new UnauthorizedError("Invalid email or password");
    }

    if (employee.status === "TERMINATED" || employee.status === "SUSPENDED") {
      throw new UnauthorizedError("Your account is inactive. Contact HR.");
    }

    const isValid = await bcrypt.compare(password, employee.passwordHash);
    if (!isValid) {
      throw new UnauthorizedError("Invalid email or password");
    }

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
