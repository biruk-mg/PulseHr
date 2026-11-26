import fs from "node:fs";
import path from "node:path";

const files = {
  "package.json": JSON.stringify(
    {
      name: "ripplesync-hrms",
      version: "0.2.0",
      private: true,
      scripts: {
        dev: "next dev",
        build: "prisma generate && next build",
        start: "next start",
        lint: "next lint",
        typecheck: "tsc --noEmit",
        "db:generate": "prisma generate",
        "db:push": "prisma db push",
        "db:migrate": "prisma migrate dev",
        "db:studio": "prisma studio",
        "db:seed": "tsx prisma/seed.ts",
      },
      dependencies: {
        "@prisma/client": "^6.4.0",
        "lucide-react": "^0.475.0",
        next: "^16.0.0",
        react: "^19.0.0",
        "react-dom": "^19.0.0",
        zod: "^3.24.2",
      },
      devDependencies: {
        "@types/node": "^22.13.4",
        "@types/react": "^19.0.8",
        "@types/react-dom": "^19.0.3",
        autoprefixer: "^10.4.20",
        postcss: "^8.5.2",
        prisma: "^6.4.0",
        tailwindcss: "^3.4.17",
        tsx: "^4.19.3",
        typescript: "^5.7.3",
      },
    },
    null,
    2
  ),

  "tsconfig.json": JSON.stringify(
    {
      compilerOptions: {
        target: "ES2022",
        lib: ["dom", "dom.iterable", "esnext"],
        allowJs: true,
        skipLibCheck: true,
        strict: true,
        noUncheckedIndexedAccess: true,
        noEmit: true,
        esModuleInterop: true,
        module: "esnext",
        moduleResolution: "bundler",
        resolveJsonModule: true,
        isolatedModules: true,
        jsx: "preserve",
        incremental: true,
        plugins: [{ name: "next" }],
        paths: {
          "@/*": ["./src/*"],
        },
      },
      include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
      exclude: ["node_modules"],
    },
    null,
    2
  ),

  "next.config.ts": `import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
`,

  "postcss.config.mjs": `const config = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};

export default config;
`,

  "tailwind.config.ts": `import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          plum: "#2B1329",
          plumHover: "#3B1B38",
          amber: "#F5A623",
          amberHover: "#E09212",
          canvas: "#F8F9FA",
        },
      },
    },
  },
  plugins: [],
};

export default config;
`,

  ".gitignore": `node_modules/
.next/
out/
build/
.env
.env*.local
*.log
.DS_Store
Thumbs.db
`,

  ".env.example": `# Neon PostgreSQL Connection Strings
# 1. Pooled connection URL (used by Prisma Client at runtime)
DATABASE_URL="postgresql://USER:PASSWORD@ep-your-project-pooler.region.aws.neon.tech/neondb?sslmode=require"

# 2. Direct unpooled connection URL (used by Prisma CLI for migrations & db push)
DIRECT_URL="postgresql://USER:PASSWORD@ep-your-project.region.aws.neon.tech/neondb?sslmode=require"

# Application Security & Biometric Ingestion Secret
APP_AUTH_SECRET="replace-with-a-32-char-random-secret"
BIOMETRIC_WEBHOOK_SECRET="replace-with-device-sync-secret"
DEFAULT_ORG_TIMEZONE="Africa/Addis_Ababa"
`,

  "prisma/schema.prisma": `// RippleSync HRIS - Complete Multi-Industry Schema (Restaurants, Hotels, Offices)
// Database: Neon PostgreSQL

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

enum IndustryType {
  RESTAURANT_HOSPITALITY
  HOTEL_RESORT
  CORPORATE_OFFICE
  RETAIL_SUPERMARKET
}

enum SystemRole {
  SUPER_ADMIN
  HR_MANAGER
  BRANCH_MANAGER
  DEPARTMENT_MANAGER
  EMPLOYEE
}

enum EmploymentStatus {
  ONBOARDING
  ACTIVE
  ON_LEAVE
  SUSPENDED
  TERMINATED
}

enum DayOfWeek {
  MONDAY
  TUESDAY
  WEDNESDAY
  THURSDAY
  FRIDAY
  SATURDAY
  SUNDAY
}

enum PunchSource {
  BIOMETRIC_WEBHOOK
  BIOMETRIC_BRIDGE
  CSV_IMPORT
  MANUAL_OVERRIDE
}

enum AttendanceStatus {
  PRESENT
  LATE
  ABSENT
  WEEKLY_REST_DAY
  PUBLIC_HOLIDAY
  ON_LEAVE
  MISSING_OUT_PUNCH
}

enum LeaveType {
  ANNUAL
  SICK
  MATERNITY
  PATERNITY
  COMPASSIONATE
  UNPAID
}

enum RequestStatus {
  PENDING
  APPROVED
  DECLINED
  CANCELLED
}

model Organization {
  id                     String       @id @default(cuid())
  name                   String
  slug                   String       @unique
  industry               IndustryType @default(RESTAURANT_HOSPITALITY)
  timezone               String       @default("Africa/Addis_Ababa")
  currency               String       @default("ETB")
  // Optional feature toggles so one platform fits restaurants, hotels & offices
  enableServiceCharge    Boolean      @default(true)
  enableHealthCertAlerts Boolean      @default(true)
  enableEthiopianTax     Boolean      @default(true)
  createdAt              DateTime     @default(now())
  updatedAt              DateTime     @updatedAt

  branches       Branch[]
  departments    Department[]
  employees      Employee[]
  shiftTemplates ShiftTemplate[]
  devices        BiometricDevice[]
  holidays       PublicHoliday[]
  auditLogs      AuditLog[]
}

model Branch {
  id             String       @id @default(cuid())
  organizationId String
  organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  name           String       // e.g., "Bole Flagship", "Kazanchis Branch", "Head Office"
  location       String?
  employees      Employee[]
  devices        BiometricDevice[]
  createdAt      DateTime     @default(now())

  @@unique([organizationId, name])
}

model Department {
  id             String       @id @default(cuid())
  organizationId String
  organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  name           String       // e.g., "Kitchen", "Front of House", "Housekeeping", "Finance"
  employees      Employee[]
  createdAt      DateTime     @default(now())

  @@unique([organizationId, name])
}

// Reusable shift templates created by managers (Standard, Split Shift, or Overnight)
model ShiftTemplate {
  id                 String   @id @default(cuid())
  organizationId     String
  organization       Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  name               String   // e.g., "Morning Kitchen 06:30-14:30", "Split Barista", "Night Reception"
  colorHex           String   @default("#2B1329")
  // JSON array of segments: [{ "startMinutes": 660, "endMinutes": 900 }, { "startMinutes": 1080, "endMinutes": 1320 }]
  segments           Json
  crossesMidnight    Boolean  @default(false)
  gracePeriodMinutes Int      @default(15)
  expectedWorkMins   Int      @default(480)
  createdAt          DateTime @default(now())

  weeklySchedules    EmployeeWeeklySchedule[]
  scheduleOverrides  ShiftAssignmentOverride[]

  @@unique([organizationId, name])
}

model Employee {
  id                   String           @id @default(cuid())
  organizationId       String
  organization         Organization     @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  employeeCode         String           // e.g., "EMP-001"
  biometricUserId      String?          // Maps to ZKTeco/Hikvision terminal ID
  firstName            String
  lastName             String
  email                String           @unique
  phone                String?
  passwordHash         String?          // Populated in Patch 03 Auth
  jobTitle             String
  role                 SystemRole       @default(EMPLOYEE)
  status               EmploymentStatus @default(ACTIVE)
  hireDate             DateTime

  branchId             String?
  branch               Branch?          @relation(fields: [branchId], references: [id], onDelete: SetNull)
  departmentId         String?
  department           Department?      @relation(fields: [departmentId], references: [id], onDelete: SetNull)
  managerId            String?
  manager              Employee?        @relation("OrgHierarchy", fields: [managerId], references: [id], onDelete: SetNull)
  directReports        Employee[]       @relation("OrgHierarchy")

  // Ethiopian Compensation & Hospitality Fields
  baseSalaryEtb        Float            @default(0)
  transportAllowance   Float            @default(0)
  serviceChargePoints  Float            @default(1.0) // 0 for office/non-tipped staff
  pensionEnabled       Boolean          @default(true) // 7% employee / 11% employer
  healthCertExpiry     DateTime?        // Food handler medical certificate expiry
  annualLeaveBalance   Float            @default(16) // Ethiopian Labour Proclamation base

  weeklySchedules      EmployeeWeeklySchedule[]
  scheduleOverrides    ShiftAssignmentOverride[]
  rawPunches           BiometricPunchLog[]
  attendanceRecords    AttendanceRecord[]
  leaveRequests        LeaveRequest[]
  onboardingTasks      OnboardingTask[]

  createdAt            DateTime         @default(now())
  updatedAt            DateTime         @updatedAt

  @@unique([organizationId, employeeCode])
  @@unique([organizationId, biometricUserId])
  @@index([organizationId, status])
}

// Per-employee 7-day customizable schedule (supports custom rest days & mixed shifts)
model EmployeeWeeklySchedule {
  id              String         @id @default(cuid())
  employeeId      String
  employee        Employee       @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  dayOfWeek       DayOfWeek
  isWeeklyRestDay Boolean        @default(false)
  shiftTemplateId String?
  shiftTemplate   ShiftTemplate? @relation(fields: [shiftTemplateId], references: [id], onDelete: SetNull)

  @@unique([employeeId, dayOfWeek])
}

// Date-specific shift swap or custom schedule override
model ShiftAssignmentOverride {
  id              String         @id @default(cuid())
  employeeId      String
  employee        Employee       @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  targetDate      DateTime       @db.Date
  isRestDay       Boolean        @default(false)
  shiftTemplateId String?
  shiftTemplate   ShiftTemplate? @relation(fields: [shiftTemplateId], references: [id], onDelete: SetNull)
  note            String?

  @@unique([employeeId, targetDate])
}

model BiometricDevice {
  id             String       @id @default(cuid())
  organizationId String
  organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  branchId       String?
  branch         Branch?      @relation(fields: [branchId], references: [id], onDelete: SetNull)
  serialNumber   String       @unique
  deviceName     String
  apiKeyHash     String
  lastHeartbeat  DateTime?
  punches        BiometricPunchLog[]
  createdAt      DateTime     @default(now())
}

// Append-only raw fingerprint events (Idempotent via unique composite key)
model BiometricPunchLog {
  id              String          @id @default(cuid())
  deviceId        String
  device          BiometricDevice @relation(fields: [deviceId], references: [id], onDelete: Cascade)
  biometricUserId String
  employeeId      String?
  employee        Employee?       @relation(fields: [employeeId], references: [id], onDelete: SetNull)
  punchedAt       DateTime        // Stored in UTC
  verifyMode      String?         // FINGERPRINT, FACE, PIN
  source          PunchSource
  rawPayload      Json?
  createdAt       DateTime        @default(now())

  @@unique([deviceId, biometricUserId, punchedAt])
  @@index([employeeId, punchedAt])
}

// Computed daily attendance with Ethiopian Labor Law overtime buckets
model AttendanceRecord {
  id               String           @id @default(cuid())
  employeeId       String
  employee         Employee         @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  workDate         DateTime         @db.Date
  firstIn          DateTime?
  lastOut          DateTime?
  workedMinutes    Int              @default(0)
  lateMinutes      Int              @default(0)
  // Overtime breakdown per Ethiopian Labour Proclamation No. 1156/2019
  otDay150Minutes  Int              @default(0) // 06:00 - 22:00 (1.5x)
  otNight175Mins   Int              @default(0) // 22:00 - 06:00 (1.75x)
  otRestDay200Mins Int              @default(0) // Assigned weekly rest day (2.0x)
  otHoliday250Mins Int              @default(0) // Public holiday (2.5x)
  status           AttendanceStatus
  isLocked         Boolean          @default(false) // Locked after payroll run
  isManualOverride Boolean          @default(false)
  overrideReason   String?
  updatedAt        DateTime         @updatedAt

  @@unique([employeeId, workDate])
}

model PublicHoliday {
  id             String       @id @default(cuid())
  organizationId String
  organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  name           String
  holidayDate    DateTime     @db.Date

  @@unique([organizationId, holidayDate])
}

model LeaveRequest {
  id           String        @id @default(cuid())
  employeeId   String
  employee     Employee      @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  leaveType    LeaveType
  startDate    DateTime      @db.Date
  endDate      DateTime      @db.Date
  totalDays    Float
  reason       String?
  status       RequestStatus @default(PENDING)
  reviewedById String?
  createdAt    DateTime      @default(now())
}

model OnboardingTask {
  id          String    @id @default(cuid())
  employeeId  String
  employee    Employee  @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  category    String    // "HR_DOCS", "HEALTH_CERT", "BIOMETRIC_ENROLL", "UNIFORM_IT"
  title       String
  isCompleted Boolean   @default(false)
  completedAt DateTime?
}

model AuditLog {
  id             String       @id @default(cuid())
  organizationId String
  organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  actorId        String
  entityType     String
  entityId       String
  action         String
  beforeState    Json?
  afterState     Json?
  createdAt      DateTime     @default(now())
}
`,

  "prisma/seed.ts": `import { PrismaClient, DayOfWeek, IndustryType, SystemRole, EmploymentStatus, AttendanceStatus, PunchSource } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding RippleSync HRIS (Addis Ababa Hospitality & Multi-Shift Demo)...");

  const org = await prisma.organization.upsert({
    where: { slug: "habesha-table-group" },
    update: {},
    create: {
      name: "Habesha Table Hospitality Group",
      slug: "habesha-table-group",
      industry: IndustryType.RESTAURANT_HOSPITALITY,
      timezone: "Africa/Addis_Ababa",
      currency: "ETB",
      enableServiceCharge: true,
      enableHealthCertAlerts: true,
      enableEthiopianTax: true,
    },
  });

  const boleBranch = await prisma.branch.upsert({
    where: { organizationId_name: { organizationId: org.id, name: "Bole Medhanialem Flagship" } },
    update: {},
    create: {
      organizationId: org.id,
      name: "Bole Medhanialem Flagship",
      location: "Bole Sub-City, Addis Ababa",
    },
  });

  const deptMgmt = await prisma.department.upsert({
    where: { organizationId_name: { organizationId: org.id, name: "Operations & Management" } },
    update: {},
    create: { organizationId: org.id, name: "Operations & Management" },
  });

  const deptKitchen = await prisma.department.upsert({
    where: { organizationId_name: { organizationId: org.id, name: "Kitchen & Culinary" } },
    update: {},
    create: { organizationId: org.id, name: "Kitchen & Culinary" },
  });

  const deptFoh = await prisma.department.upsert({
    where: { organizationId_name: { organizationId: org.id, name: "Front of House & Bar" } },
    update: {},
    create: { organizationId: org.id, name: "Front of House & Bar" },
  });

  // Custom Shift Templates (Office, Kitchen Morning, Split Barista/Server)
  const officeShift = await prisma.shiftTemplate.upsert({
    where: { organizationId_name: { organizationId: org.id, name: "Management Day (08:30 - 17:30)" } },
    update: {},
    create: {
      organizationId: org.id,
      name: "Management Day (08:30 - 17:30)",
      colorHex: "#2B1329",
      segments: [{ startMinutes: 510, endMinutes: 1050 }],
      crossesMidnight: false,
      gracePeriodMinutes: 15,
      expectedWorkMins: 480,
    },
  });

  const morningKitchen = await prisma.shiftTemplate.upsert({
    where: { organizationId_name: { organizationId: org.id, name: "Morning Kitchen (06:30 - 15:00)" } },
    update: {},
    create: {
      organizationId: org.id,
      name: "Morning Kitchen (06:30 - 15:00)",
      colorHex: "#D97706",
      segments: [{ startMinutes: 390, endMinutes: 900 }],
      crossesMidnight: false,
      gracePeriodMinutes: 10,
      expectedWorkMins: 480,
    },
  });

  const splitServerShift = await prisma.shiftTemplate.upsert({
    where: { organizationId_name: { organizationId: org.id, name: "Split Lunch & Dinner (11:00-15:00 & 18:00-22:30)" } },
    update: {},
    create: {
      organizationId: org.id,
      name: "Split Lunch & Dinner (11:00-15:00 & 18:00-22:30)",
      colorHex: "#0D9488",
      segments: [
        { startMinutes: 660, endMinutes: 900 },
        { startMinutes: 1080, endMinutes: 1350 },
      ],
      crossesMidnight: false,
      gracePeriodMinutes: 10,
      expectedWorkMins: 510,
    },
  });

  // Employees
  const gm = await prisma.employee.upsert({
    where: { email: "selam.tadesse@habeshatable.et" },
    update: {},
    create: {
      organizationId: org.id,
      employeeCode: "EMP-001",
      biometricUserId: "101",
      firstName: "Selam",
      lastName: "Tadesse",
      email: "selam.tadesse@habeshatable.et",
      phone: "+251911203040",
      jobTitle: "General Manager",
      role: SystemRole.SUPER_ADMIN,
      status: EmploymentStatus.ACTIVE,
      hireDate: new Date("2024-02-01"),
      branchId: boleBranch.id,
      departmentId: deptMgmt.id,
      baseSalaryEtb: 38000,
      transportAllowance: 2200,
      serviceChargePoints: 0,
      annualLeaveBalance: 18,
    },
  });

  const headChef = await prisma.employee.upsert({
    where: { email: "dawit.bekele@habeshatable.et" },
    update: {},
    create: {
      organizationId: org.id,
      employeeCode: "EMP-002",
      biometricUserId: "102",
      firstName: "Dawit",
      lastName: "Bekele",
      email: "dawit.bekele@habeshatable.et",
      phone: "+251911556677",
      jobTitle: "Executive Head Chef",
      role: SystemRole.DEPARTMENT_MANAGER,
      status: EmploymentStatus.ACTIVE,
      hireDate: new Date("2024-04-15"),
      branchId: boleBranch.id,
      departmentId: deptKitchen.id,
      managerId: gm.id,
      baseSalaryEtb: 29000,
      transportAllowance: 1500,
      serviceChargePoints: 2.0,
      healthCertExpiry: new Date("2026-12-20"),
      annualLeaveBalance: 16,
    },
  });

  const leadServer = await prisma.employee.upsert({
    where: { email: "hanna.mekonnen@habeshatable.et" },
    update: {},
    create: {
      organizationId: org.id,
      employeeCode: "EMP-003",
      biometricUserId: "103",
      firstName: "Hanna",
      lastName: "Mekonnen",
      email: "hanna.mekonnen@habeshatable.et",
      phone: "+251912889900",
      jobTitle: "Senior Shift Captain",
      role: SystemRole.EMPLOYEE,
      status: EmploymentStatus.ACTIVE,
      hireDate: new Date("2025-01-10"),
      branchId: boleBranch.id,
      departmentId: deptFoh.id,
      managerId: gm.id,
      baseSalaryEtb: 12500,
      transportAllowance: 1000,
      serviceChargePoints: 1.5,
      healthCertExpiry: new Date("2027-03-15"),
      annualLeaveBalance: 14.5,
    },
  });

  // Assign custom per-employee weekly schedules (with staggered rest days!)
  const allDays: DayOfWeek[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

  for (const day of allDays) {
    // GM: Sunday off, Management Day Mon-Sat
    await prisma.employeeWeeklySchedule.upsert({
      where: { employeeId_dayOfWeek: { employeeId: gm.id, dayOfWeek: day } },
      update: {},
      create: {
        employeeId: gm.id,
        dayOfWeek: day,
        isWeeklyRestDay: day === "SUNDAY",
        shiftTemplateId: day === "SUNDAY" ? null : officeShift.id,
      },
    });

    // Head Chef: Monday off (busy weekends!), Morning Kitchen Tue-Sun
    await prisma.employeeWeeklySchedule.upsert({
      where: { employeeId_dayOfWeek: { employeeId: headChef.id, dayOfWeek: day } },
      update: {},
      create: {
        employeeId: headChef.id,
        dayOfWeek: day,
        isWeeklyRestDay: day === "MONDAY",
        shiftTemplateId: day === "MONDAY" ? null : morningKitchen.id,
      },
    });

    // Lead Server: Tuesday off, Split Shift on Fri/Sat, Morning/Split other days
    await prisma.employeeWeeklySchedule.upsert({
      where: { employeeId_dayOfWeek: { employeeId: leadServer.id, dayOfWeek: day } },
      update: {},
      create: {
        employeeId: leadServer.id,
        dayOfWeek: day,
        isWeeklyRestDay: day === "TUESDAY",
        shiftTemplateId: day === "TUESDAY" ? null : splitServerShift.id,
      },
    });
  }

  // Biometric Device
  const device = await prisma.biometricDevice.upsert({
    where: { serialNumber: "ZK-BOLE-001" },
    update: {},
    create: {
      organizationId: org.id,
      branchId: boleBranch.id,
      serialNumber: "ZK-BOLE-001",
      deviceName: "Bole Staff Entrance ZKTeco K40",
      apiKeyHash: "demo-device-key-hash",
      lastHeartbeat: new Date(),
    },
  });

  // Sample Biometric Punch & Computed Attendance Record for Today
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const punchIn = new Date(today);
  punchIn.setUTCHours(5, 28, 0, 0); // 08:28 EAT (UTC+3)

  await prisma.biometricPunchLog.upsert({
    where: {
      deviceId_biometricUserId_punchedAt: {
        deviceId: device.id,
        biometricUserId: "101",
        punchedAt: punchIn,
      },
    },
    update: {},
    create: {
      deviceId: device.id,
      biometricUserId: "101",
      employeeId: gm.id,
      punchedAt: punchIn,
      verifyMode: "FINGERPRINT",
      source: PunchSource.BIOMETRIC_WEBHOOK,
    },
  });

  await prisma.attendanceRecord.upsert({
    where: { employeeId_workDate: { employeeId: gm.id, workDate: today } },
    update: {},
    create: {
      employeeId: gm.id,
      workDate: today,
      firstIn: punchIn,
      workedMinutes: 0,
      lateMinutes: 0,
      status: AttendanceStatus.PRESENT,
    },
  });

  console.log("✔ Seed completed: Organization, Branch, 3 Custom Shift Templates, 3 Employees, Staggered Rest Days & Biometric Device.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
`,

  "src/server/db/prisma.ts": `import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
`,

  "src/server/shared/errors.ts": `export class DomainError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(message: string, code = "DOMAIN_ERROR", statusCode = 400) {
    super(message);
    this.name = "DomainError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message = "Authentication required") {
    super(message, "UNAUTHORIZED", 401);
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = "Insufficient permissions") {
    super(message, "FORBIDDEN", 403);
  }
}

export class NotFoundError extends DomainError {
  constructor(resource = "Resource") {
    super(\`\${resource} not found\`, "NOT_FOUND", 404);
  }
}
`,

  "src/server/shared/http.ts": `import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { DomainError } from "./errors";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function handleApiError(error: unknown) {
  if (error instanceof DomainError) {
    return NextResponse.json(
      { ok: false, error: { code: error.code, message: error.message } },
      { status: error.statusCode }
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid request payload",
          issues: error.flatten().fieldErrors,
        },
      },
      { status: 422 }
    );
  }

  console.error("[Unhandled API Error]", error);
  return NextResponse.json(
    { ok: false, error: { code: "INTERNAL_ERROR", message: "Unexpected server error" } },
    { status: 500 }
  );
}
`,

  "src/app/api/health/route.ts": `import { prisma } from "@/server/db/prisma";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const start = Date.now();
    const [orgCount, employeeCount] = await Promise.all([
      prisma.organization.count(),
      prisma.employee.count(),
    ]);
    const dbLatencyMs = Date.now() - start;

    return ok({
      status: "healthy",
      patch: "02",
      database: "neon-postgresql",
      dbLatencyMs,
      seededOrganizations: orgCount,
      seededEmployees: employeeCount,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
`,

  "src/app/globals.css": `@tailwind base;
@tailwind components;
@tailwind utilities;

body {
  background-color: #f8f9fa;
  color: #111827;
}
`,

  "src/app/layout.tsx": `import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RippleSync HRIS | Flexible Shifts, Biometric Attendance & Ethiopian Payroll",
  description: "Multi-industry HRIS built for Restaurants, Hotels, and Offices",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
`,

  "src/app/page.tsx": `import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let employees: Awaited<ReturnType<typeof prisma.employee.findMany>> = [];
  let dbConnected = false;

  try {
    employees = await prisma.employee.findMany({
      include: { department: true, branch: true, weeklySchedules: { include: { shiftTemplate: true } } },
      orderBy: { employeeCode: "asc" },
    });
    dbConnected = true;
  } catch {
    dbConnected = false;
  }

  return (
    <main className="min-h-screen p-8 max-w-6xl mx-auto">
      <div className="bg-brand-plum text-white rounded-2xl p-6 mb-8 flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-brand-amber">
            Patch 02 • Multi-Industry Schema & Custom Per-Employee Shifts
          </span>
          <h1 className="text-2xl font-bold mt-1">RippleSync HRIS Workspace</h1>
          <p className="text-sm text-white/75 mt-1">
            Configured for Restaurants, Hotels & Corporate Offices • Neon PostgreSQL
          </p>
        </div>
        <div className="text-right">
          <span
            className={\`inline-block px-3 py-1 rounded-full text-xs font-semibold \${
              dbConnected ? "bg-emerald-500/20 text-emerald-200" : "bg-amber-500/20 text-amber-200"
            }\`}
          >
            {dbConnected ? \`Neon DB Connected (\${employees.length} Staff)\` : "Awaiting .env Neon URL"}
          </span>
        </div>
      </div>

      {!dbConnected ? (
        <div className="bg-white border border-amber-300 rounded-xl p-6 text-sm text-gray-700 space-y-2">
          <p className="font-semibold text-gray-900">Next Step: Connect your Neon PostgreSQL Database</p>
          <p>1. Copy <code>.env.example</code> to <code>.env</code> and paste your Neon <code>DATABASE_URL</code> and <code>DIRECT_URL</code>.</p>
          <p>2. Run <code>npm run db:push && npm run db:seed</code> in Bash, then refresh this page.</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Seeded Workforce & Custom Shift Profiles</h2>
            <span className="text-xs text-gray-500">Ethiopian Labour Proclamation Overtime Ready</span>
          </div>
          <div className="divide-y divide-gray-100">
            {employees.map((emp) => {
              const restDay = emp.weeklySchedules.find((s) => s.isWeeklyRestDay)?.dayOfWeek ?? "NONE";
              const primaryShift = emp.weeklySchedules.find((s) => s.shiftTemplate)?.shiftTemplate?.name ?? "Custom";
              return (
                <div key={emp.id} className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-gray-900">
                      {emp.firstName} {emp.lastName}{" "}
                      <span className="text-xs font-normal text-gray-500">({emp.employeeCode} • Bio ID: {emp.biometricUserId})</span>
                    </p>
                    <p className="text-sm text-gray-600">
                      {emp.jobTitle} • {emp.department?.name} • {emp.branch?.name}
                    </p>
                  </div>
                  <div className="text-right text-xs space-y-1">
                    <div className="font-medium text-brand-plum">{primaryShift}</div>
                    <div className="text-gray-500">
                      Rest Day: <span className="font-semibold text-gray-700">{restDay}</span> • Base: ETB {emp.baseSalaryEtb.toLocaleString()}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </main>
  );
}
`,
};

for (const [relPath, content] of Object.entries(files)) {
  const fullPath = path.join(process.cwd(), relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, "utf8");
  console.log(`✔ Wrote ${relPath}`);
}

console.log("\n✅ Patch 02 files written!");
