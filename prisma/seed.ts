import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { generateDeviceKey, hashDeviceKey } from "../src/server/modules/biometric/device-auth";
import { PrismaClient, DayOfWeek, IndustryType, SystemRole, EmploymentStatus, AttendanceStatus, PunchSource } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_SEED !== "true") {
    throw new Error("Refusing to seed demo data with NODE_ENV=production. Set ALLOW_SEED=true if you really mean it.");
  }
  console.log("Seeding PulseHr (Addis Ababa Hospitality & Multi-Shift Demo)...");
  // Demo accounts get a password from SEED_PASSWORD, or a random one printed at the end. Never a fixed default.
  const seedPassword = process.env.SEED_PASSWORD || randomBytes(9).toString("base64url");
  const defaultPasswordHash = await bcrypt.hash(seedPassword, 10);
  const demoDeviceKey = generateDeviceKey();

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

  let boleBranch = await prisma.branch.findFirst({ where: { organizationId: org.id, name: "Bole Medhanialem Flagship" } });
if (boleBranch) {
  boleBranch = await prisma.branch.update({ where: { id: boleBranch.id }, data: {} });
} else {
  boleBranch = await prisma.branch.create({ data: {
      organizationId: org.id,
      name: "Bole Medhanialem Flagship",
      location: "Bole Sub-City, Addis Ababa",
    } });
}

  let deptMgmt = await prisma.department.findFirst({ where: { organizationId: org.id, name: "Operations & Management" } });
if (deptMgmt) {
  deptMgmt = await prisma.department.update({ where: { id: deptMgmt.id }, data: {} });
} else {
  deptMgmt = await prisma.department.create({ data: { organizationId: org.id, name: "Operations & Management" } });
}

  let deptKitchen = await prisma.department.findFirst({ where: { organizationId: org.id, name: "Kitchen & Culinary" } });
if (deptKitchen) {
  deptKitchen = await prisma.department.update({ where: { id: deptKitchen.id }, data: {} });
} else {
  deptKitchen = await prisma.department.create({ data: { organizationId: org.id, name: "Kitchen & Culinary" } });
}

  let deptFoh = await prisma.department.findFirst({ where: { organizationId: org.id, name: "Front of House & Bar" } });
if (deptFoh) {
  deptFoh = await prisma.department.update({ where: { id: deptFoh.id }, data: {} });
} else {
  deptFoh = await prisma.department.create({ data: { organizationId: org.id, name: "Front of House & Bar" } });
}

  // Custom Shift Templates (Office, Kitchen Morning, Split Barista/Server)
  let officeShift = await prisma.shiftTemplate.findFirst({ where: { organizationId: org.id, name: "Management Day (08:30 - 17:30)" } });
if (officeShift) {
  officeShift = await prisma.shiftTemplate.update({ where: { id: officeShift.id }, data: {} });
} else {
  officeShift = await prisma.shiftTemplate.create({ data: {
      organizationId: org.id,
      name: "Management Day (08:30 - 17:30)",
      colorHex: "#2B1329",
      segments: [{ startMinutes: 510, endMinutes: 1050 }],
      crossesMidnight: false,
      gracePeriodMinutes: 15,
      expectedWorkMins: 480,
    } });
}

  let morningKitchen = await prisma.shiftTemplate.findFirst({ where: { organizationId: org.id, name: "Morning Kitchen (06:30 - 15:00)" } });
if (morningKitchen) {
  morningKitchen = await prisma.shiftTemplate.update({ where: { id: morningKitchen.id }, data: {} });
} else {
  morningKitchen = await prisma.shiftTemplate.create({ data: {
      organizationId: org.id,
      name: "Morning Kitchen (06:30 - 15:00)",
      colorHex: "#D97706",
      segments: [{ startMinutes: 390, endMinutes: 900 }],
      crossesMidnight: false,
      gracePeriodMinutes: 10,
      expectedWorkMins: 480,
    } });
}

  let splitServerShift = await prisma.shiftTemplate.findFirst({ where: { organizationId: org.id, name: "Split Lunch & Dinner (11:00-15:00 & 18:00-22:30)" } });
if (splitServerShift) {
  splitServerShift = await prisma.shiftTemplate.update({ where: { id: splitServerShift.id }, data: {} });
} else {
  splitServerShift = await prisma.shiftTemplate.create({ data: {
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
    } });
}

  // Employees
  const gm = await prisma.employee.upsert({
    where: { email: "selam.tadesse@habeshatable.et" },
    update: { passwordHash: defaultPasswordHash },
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
      passwordHash: defaultPasswordHash,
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
    update: { passwordHash: defaultPasswordHash },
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
      passwordHash: defaultPasswordHash,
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
    update: { passwordHash: defaultPasswordHash },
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
      passwordHash: defaultPasswordHash,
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
    update: { apiKeyHash: hashDeviceKey(demoDeviceKey) },
    create: {
      organizationId: org.id,
      branchId: boleBranch.id,
      serialNumber: "ZK-BOLE-001",
      deviceName: "Bole Staff Entrance ZKTeco K40",
      apiKeyHash: hashDeviceKey(demoDeviceKey),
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

  console.log(`Demo account password: ${seedPassword}`);
  console.log(`Demo device ZK-BOLE-001 key (shown once): ${demoDeviceKey}`);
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
