import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/server/db/prisma";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { DomainError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const onboardSchema = z.object({
  companyName: z.string().min(2).max(140),
  slug: z.string().min(2).max(80).optional(),
  industry: z
    .enum(["RESTAURANT_HOSPITALITY", "HOTEL_RESORT", "CORPORATE_OFFICE", "RETAIL_SUPERMARKET"])
    .default("RESTAURANT_HOSPITALITY"),
  hrFirstName: z.string().min(1).max(80),
  hrLastName: z.string().min(1).max(80),
  hrEmail: z.string().email(),
  hrPassword: z.string().min(10, "Use at least 10 characters").max(120),
  hrPhone: z.string().max(40).optional(),
});

function toSlug(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "client-org";
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("SUPER_ADMIN");
    const body = await request.json();
    const parsed = onboardSchema.parse(body);

    const normalizedEmail = parsed.hrEmail.trim().toLowerCase();
    const existingUser = await prisma.employee.findUnique({
      where: { email: normalizedEmail },
    });
    if (existingUser) {
      throw new DomainError("An account with this HR email already exists.", "409");
    }

    const baseSlug = toSlug(parsed.slug || parsed.companyName);
    const existingSlug = await prisma.organization.findUnique({
      where: { slug: baseSlug },
    });
    const finalSlug = existingSlug
      ? baseSlug + "-" + Math.floor(100 + Math.random() * 900)
      : baseSlug;

    const passwordHash = await bcrypt.hash(parsed.hrPassword, 10);

    const result = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: parsed.companyName.trim(),
          slug: finalSlug,
          industry: parsed.industry,
          timezone: "Africa/Addis_Ababa",
          currency: "ETB",
          enableServiceCharge:
            parsed.industry === "RESTAURANT_HOSPITALITY" || parsed.industry === "HOTEL_RESORT",
          enableHealthCertAlerts:
            parsed.industry === "RESTAURANT_HOSPITALITY" || parsed.industry === "HOTEL_RESORT",
          enableEthiopianTax: true,
        },
      });

      const hrUser = await tx.employee.create({
        data: {
          organizationId: org.id,
          employeeCode: "HR-001",
          biometricUserId: "HR1",
          firstName: parsed.hrFirstName.trim(),
          lastName: parsed.hrLastName.trim(),
          email: normalizedEmail,
          phone: parsed.hrPhone?.trim() || null,
          passwordHash,
          jobTitle: "HR Manager",
          role: "HR_MANAGER",
          status: "ACTIVE",
          hireDate: new Date(),
          baseSalaryEtb: 0,
          transportAllowance: 0,
          serviceChargePoints: 0,
          pensionEnabled: true,
        },
      });

      return { org, hrUser };
    });

    await recordAuditLog({
      organizationId: String(session.organizationId),
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "CLIENT_ONBOARDED",
      entityType: "Organization",
      entityId: result.org.id,
      details:
        "Onboarded '" +
        result.org.name +
        "' (" +
        result.org.slug +
        ") with HR login " +
        result.hrUser.email,
    });

    return ok(
      {
        organization: {
          id: result.org.id,
          name: result.org.name,
          slug: result.org.slug,
        },
        hrAccount: {
          id: result.hrUser.id,
          email: result.hrUser.email,
          fullName: result.hrUser.firstName + " " + result.hrUser.lastName,
          role: result.hrUser.role,
        },
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
