import type { SystemRole } from "@prisma/client";
import { ForbiddenError, UnauthorizedError } from "@/server/shared/errors";
import { getCurrentSession, type SessionPayload } from "./session";

const ROLE_WEIGHT: Record<SystemRole, number> = {
  SUPER_ADMIN: 100,
  HR_MANAGER: 80,
  BRANCH_MANAGER: 60,
  DEPARTMENT_MANAGER: 40,
  EMPLOYEE: 10,
};

export async function requireSession(): Promise<SessionPayload> {
  const session = await getCurrentSession();
  if (!session) {
    throw new UnauthorizedError("Please sign in to access this resource");
  }
  return session;
}

export async function requireMinRole(minRole: SystemRole): Promise<SessionPayload> {
  const session = await requireSession();
  if (ROLE_WEIGHT[session.role] < ROLE_WEIGHT[minRole]) {
    throw new ForbiddenError(`Role ${session.role} cannot perform this action (requires ${minRole})`);
  }
  return session;
}

export function canViewCompensation(session: SessionPayload, targetEmployeeId: string): boolean {
  if (session.role === "SUPER_ADMIN" || session.role === "HR_MANAGER") return true;
  return session.userId === targetEmployeeId;
}
