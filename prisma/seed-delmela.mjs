import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const prisma = new PrismaClient();

function minutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_SEED !== "true") {
    throw new Error("Refusing to seed with NODE_ENV=production. Set ALLOW_SEED=true if you really mean it.");
  }
  // HR account password from SEED_HR_PASSWORD, or a random one printed at the end. Never a fixed default.
  const hrPassword = process.env.SEED_HR_PASSWORD || randomBytes(9).toString("base64url");

  const org = await prisma.organization.upsert({
    where: { slug: "delmela-trading" },
    update: {
      name: "Delmela Trading",
      currency: "ETB",
      timezone: "Africa/Addis_Ababa",
    },
    create: {
      name: "Delmela Trading",
      slug: "delmela-trading",
      industry: "RESTAURANT_HOSPITALITY",
      currency: "ETB",
      timezone: "Africa/Addis_Ababa",
      enableServiceCharge: true,
      enableHealthCertAlerts: true,
      enableEthiopianTax: true,
      gracePeriodMinutes: 10,
      deductLateMinutes: false,
      deductAbsentDays: true,
      overtimeEnabled: false, // Delmela pays no overtime; flip it in Reports > Policy if that changes
    },
  });

  const branchesData = [
    {
      name: "Souk Supermarket",
      code: "SOUK-SM",
      location: "Addis Ababa",
      departments: ["Sales", "Cashier", "Security", "Housekeeping", "Store"],
      shiftName: "Souk Retail Shift",
      startTime: "08:00",
      endTime: "17:00",
    },
    {
      name: "Mitmita Restaurant",
      code: "MIT-RST",
      location: "Addis Ababa",
      departments: ["Kitchen & Prep", "Dining & Service", "Bar & Beverage", "Cashier & Dispatch"],
      shiftName: "Mitmita Service Shift",
      startTime: "09:00",
      endTime: "21:00",
    },
    {
      name: "Delmela Restaurant - Branch 1",
      code: "DEL-R1",
      location: "Bole, Addis Ababa",
      departments: ["Kitchen", "Waitstaff & Service", "Barista & Drinks", "Cleaning & Stewarding"],
      shiftName: "Delmela R1 Shift",
      startTime: "08:30",
      endTime: "20:30",
    },
    {
      name: "Delmela Restaurant - Branch 2",
      code: "DEL-R2",
      location: "Summit, Addis Ababa",
      departments: ["Kitchen", "Waitstaff & Service", "Barista & Drinks", "Cleaning & Stewarding"],
      shiftName: "Delmela R2 Shift",
      startTime: "10:00",
      endTime: "22:00",
    },
    {
      name: "Raha Spa",
      code: "RAHA-SPA",
      location: "Addis Ababa",
      departments: ["Spa & Massage Therapy", "Front Desk & Booking", "Housekeeping & Laundry", "Wellness Operations"],
      shiftName: "Raha Spa Shift",
      startTime: "09:00",
      endTime: "20:00",
    },
    {
      name: "Main Office",
      code: "MAIN-HQ",
      location: "Addis Ababa",
      departments: ["Human Resources", "Finance & Accounting", "Operations & Admin", "Procurement & Supply"],
      shiftName: "Main Office Standard Shift",
      startTime: "08:30",
      endTime: "17:30",
    },
  ];

  let primaryBranchId = "";
  let primaryDeptId = "";

  for (const b of branchesData) {
    const existingBranch = await prisma.branch.findFirst({
      where: { organizationId: org.id, name: b.name },
    });

    const branch = existingBranch
      ? await prisma.branch.update({
          where: { id: existingBranch.id },
          data: { location: b.location },
        })
      : await prisma.branch.create({
          data: {
            organizationId: org.id,
            name: b.name,
            location: b.location,
          },
        });

    if (!primaryBranchId) primaryBranchId = branch.id;

    for (const deptName of b.departments) {
      const existingDept = await prisma.department.findFirst({
        where: { branchId: branch.id, name: deptName },
      });
      const dept = existingDept
        ? existingDept
        : await prisma.department.create({
            data: {
              organizationId: org.id,
              branchId: branch.id,
              name: deptName,
            },
          });
      if (!primaryDeptId) primaryDeptId = dept.id;
    }

    const existingShift = await prisma.shiftTemplate.findFirst({
      where: { organizationId: org.id, name: b.shiftName },
    });
    if (!existingShift) {
      const startMin = minutes(b.startTime);
      let endMin = minutes(b.endTime);
      if (endMin <= startMin) endMin += 1440;
      await prisma.shiftTemplate.create({
        data: {
          organizationId: org.id,
          branchId: branch.id,
          name: b.shiftName,
          segments: [{ startMinutes: startMin, endMinutes: endMin }],
          crossesMidnight: endMin > 1440,
          gracePeriodMinutes: 10,
          expectedWorkMins: endMin - startMin - 60, // one unpaid hour
        },
      });
    }
  }

  const passwordHash = await bcrypt.hash(hrPassword, 10);
  await prisma.employee.upsert({
    where: { email: "hr@delmelatrading.com" },
    update: {
      organizationId: org.id,
      firstName: "HR",
      lastName: "Admin",
      jobTitle: "HR Manager – Delmela Trading",
      role: "HR_MANAGER",
      status: "ACTIVE",
      passwordHash,
      branchId: primaryBranchId || null,
      departmentId: primaryDeptId || null,
    },
    create: {
      organizationId: org.id,
      employeeCode: "DEL-001",
      biometricUserId: "1001",
      firstName: "HR",
      lastName: "Admin",
      email: "hr@delmelatrading.com",
      phone: "+251911000001",
      passwordHash,
      jobTitle: "HR Manager – Delmela Trading",
      role: "HR_MANAGER",
      status: "ACTIVE",
      hireDate: new Date("2025-01-01T00:00:00.000Z"),
      branchId: primaryBranchId || null,
      departmentId: primaryDeptId || null,
      baseSalaryEtb: 28000,
      transportAllowance: 3500,
      serviceChargePoints: 0,
      pensionEnabled: true,
    },
  });

  console.log(`✔ Seeded Delmela Trading units, departments, shifts & HR account hr@delmelatrading.com\n  Password: ${hrPassword}  (change it after first sign-in)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
