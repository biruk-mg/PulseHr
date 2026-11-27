import Link from "next/link";
import { getCurrentSession } from "@/server/modules/auth/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getCurrentSession();
  const primaryHref = session ? "/workspace" : "/login";

  return (
    <div className="min-h-screen bg-[#fff7fd] text-[#1e1a21] flex flex-col">
      {/* Top Navigation */}
      <header className="sticky top-0 z-50 w-full bg-[#2b122e]/95 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.08)] text-white">
        <div className="h-20 w-full px-6 md:px-12 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-4">
            <img
              alt="PulseHr Golden Ribbon P Logo"
              className="h-8 w-auto object-contain rounded"
              src="/logo.png"
            />
            <span className="text-lg font-bold text-white tracking-tight">
              PulseHr
            </span>
            <span className="hidden lg:inline-flex items-center px-2 py-1 rounded-full bg-[#e9dfea]/20 text-[10px] font-bold text-[#ffddb8] uppercase tracking-wider">
              Addis Ababa • Multi-Tenant
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold">
            <a
              href="#modules"
              className="text-[#e1bae0] hover:text-white transition-colors"
            >
              Modules
            </a>
            <a
              href="#workflows"
              className="text-[#e1bae0] hover:text-white transition-colors"
            >
              How It Works
            </a>
            <a
              href="#compliance"
              className="text-[#e1bae0] hover:text-white transition-colors"
            >
              Compliance
            </a>
          </nav>

          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-lg text-sm font-semibold text-white hover:bg-[#e9dfea]/10 transition-colors"
            >
              Sign In
            </Link>
            <Link
              href={primaryHref}
              className="inline-flex items-center justify-center px-6 py-2 rounded-lg bg-[#fea619] hover:bg-[#ffb95f] text-[#2a1700] text-sm font-bold shadow-[0_1px_3px_rgba(38,13,41,0.12)] transition-colors"
            >
              Get Started
            </Link>
            <Link
              href={session ? "/workspace" : "/login"}
              aria-label="Account"
              className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center hover:bg-[#3e1a43] transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">person</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="w-full flex-1 bg-[#fff7fd]">
        <div className="flex flex-col w-full">
          {/* SECTION 1: HERO BAND */}
          <section className="relative w-full bg-[#2b122e] text-white overflow-hidden pt-8 pb-12">
            <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-[#fea619]/10 blur-3xl pointer-events-none" />
            <div className="absolute top-1/2 -right-40 w-[30rem] h-[30rem] rounded-full bg-[#735474]/15 blur-3xl pointer-events-none" />

            <div className="relative w-full max-w-7xl mx-auto px-4 md:px-8 lg:px-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                {/* Left Column: Value Prop & Conversion Bar */}
                <div className="lg:col-span-7 flex flex-col items-start space-y-6">
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#e9dfea]/15 text-[#ffddb8] shadow-sm">
                    <span className="w-2 h-2 rounded-full bg-[#fea619] animate-pulse" />
                    <span className="text-xs font-semibold tracking-wide uppercase">
                      Biometric Attendance • Proclamation OT • ETB Payroll
                    </span>
                  </div>

                  <h1 className="text-[32px] leading-[40px] md:text-[48px] md:leading-[56px] tracking-[-0.02em] text-white font-bold">
                    Unify multi-branch attendance, shifts, and Ethiopian payroll.
                    <span className="block text-[#ffddb8] mt-1">
                      Zero spreadsheet guesswork.
                    </span>
                  </h1>

                  <p className="text-base leading-6 text-[#e1bae0] max-w-2xl">
                    Engineered for Addis Ababa enterprises—from Delmela Trading to
                    Souk Supermarket. Manage fingerprint punch logs, 8am–12pm half-day
                    HR shifts, staggered rest days, progressive PAYE tax, 7%/11%
                    pensions, and hospitality service charge pools in one unified
                    cloud workspace.
                  </p>

                  <form
                    action="/login"
                    method="GET"
                    className="w-full max-w-xl flex flex-col sm:flex-row gap-2 bg-white/10 p-2 rounded-xl backdrop-blur-md shadow-lg"
                  >
                    <div className="relative flex-1">
                      <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#cfc3cb] text-[20px]">
                        mail
                      </span>
                      <input
                        name="email"
                        type="email"
                        placeholder="Enter your corporate email..."
                        className="w-full pl-11 pr-4 py-3 bg-white text-[#1e1a21] placeholder:text-[#7e747c] text-sm rounded-lg focus:outline-none focus:ring-2 focus:ring-[#fea619]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#fea619] hover:bg-[#ffb95f] text-[#2a1700] text-sm font-bold shadow-md transition-all active:scale-[0.98]"
                    >
                      <span>Start in Workspace</span>
                      <span className="material-symbols-outlined text-[18px]">
                        arrow_forward
                      </span>
                    </button>
                  </form>

                  <div className="flex flex-wrap items-center gap-6 pt-1">
                    <a
                      href="#modules"
                      className="inline-flex items-center gap-1 text-sm font-semibold text-[#ffddb8] hover:text-white transition-colors"
                    >
                      <span>Explore Platform Modules</span>
                      <span className="material-symbols-outlined text-[18px]">
                        arrow_downward
                      </span>
                    </a>
                    <span className="text-[#cfc3cb]/60">•</span>
                    <div className="flex items-center gap-2 text-xs text-[#e1bae0]">
                      <span className="material-symbols-outlined text-[#ffddb8] text-[18px]">
                        verified
                      </span>
                      <span>Labor Proclamation 1156/2019 Certified</span>
                    </div>
                  </div>

                  {/* Proof Strip directly below CTA */}
                  <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 tabular-nums">
                    <div className="p-4 rounded-lg bg-white/5 backdrop-blur-sm">
                      <div className="text-[22px] leading-[30px] text-[#ffddb8] font-bold">
                        1.5x – 2.5x
                      </div>
                      <div className="text-[10px] font-bold text-[#e1bae0] uppercase tracking-wider mt-0.5">
                        Proclamation OT Tiers
                      </div>
                    </div>
                    <div className="p-4 rounded-lg bg-white/5 backdrop-blur-sm">
                      <div className="text-[22px] leading-[30px] text-[#ffddb8] font-bold">
                        7% / 11%
                      </div>
                      <div className="text-[10px] font-bold text-[#e1bae0] uppercase tracking-wider mt-0.5">
                        POESSA / PSSSA Split
                      </div>
                    </div>
                    <div className="p-4 rounded-lg bg-white/5 backdrop-blur-sm">
                      <div className="text-[22px] leading-[30px] text-[#ffddb8] font-bold">
                        Multi-Unit
                      </div>
                      <div className="text-[10px] font-bold text-[#e1bae0] uppercase tracking-wider mt-0.5">
                        Isolated Branch Ledgers
                      </div>
                    </div>
                    <div className="p-4 rounded-lg bg-white/5 backdrop-blur-sm">
                      <div className="text-[22px] leading-[30px] text-[#ffddb8] font-bold">
                        ETB Native
                      </div>
                      <div className="text-[10px] font-bold text-[#e1bae0] uppercase tracking-wider mt-0.5">
                        PAYE Progressive Scale
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Command Center Snapshot UI Card */}
                <div className="lg:col-span-5 w-full">
                  <div className="relative w-full rounded-2xl bg-white text-[#1e1a21] shadow-2xl p-6 overflow-hidden">
                    <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#fea619] via-[#855300] to-[#2b122e]" />

                    <div className="flex items-start justify-between pb-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#fea619]" />
                          <span className="text-[10px] font-bold text-[#4c444b] uppercase tracking-wider">
                            Live HQ Instance
                          </span>
                        </div>
                        <h3 className="text-lg font-semibold text-[#2b122e]">
                          Command Center Snapshot
                        </h3>
                        <p className="text-xs text-[#7e747c]">
                          Bole Head Office &amp; Retail Branches
                        </p>
                      </div>
                      <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#efe5f0] text-xs font-semibold text-[#855300]">
                        <span className="material-symbols-outlined text-[16px] text-[#855300]">
                          groups
                        </span>
                        <span className="tabular-nums">1,248 Active</span>
                      </div>
                    </div>

                    <div className="space-y-2 py-2">
                      <div className="p-3 rounded-lg bg-[#fbf0fb] flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-[#fea619] text-[18px]">
                              badge
                            </span>
                            <span className="text-sm font-semibold text-[#1e1a21]">
                              Morning Office &amp; HR Block
                            </span>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e9dfea] text-[#4c444b]">
                            8:00 AM – 12:00 PM
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[#4c444b] text-xs">
                          <span>42 Clocked In • 0 Late</span>
                          <span className="text-[10px] font-bold text-[#855300]">
                            100% On-Time
                          </span>
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-[#fbf0fb] flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-[#855300] text-[18px]">
                              storefront
                            </span>
                            <span className="text-sm font-semibold text-[#1e1a21]">
                              Bole Branch Retail Shift A
                            </span>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#ffddb8] text-[#2a1700]">
                            9:00 AM – 6:00 PM
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[#4c444b] text-xs">
                          <span>118 Clocked In (ZKTeco Biometric)</span>
                          <span className="text-[10px] font-bold text-[#4c444b]">
                            Sync: 12s ago
                          </span>
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-[#fbf0fb] flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-[#7e747c] text-[18px]">
                              restaurant
                            </span>
                            <span className="text-sm font-semibold text-[#1e1a21]">
                              Kazanchis Hospitality Pool
                            </span>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#efe5f0] text-[#7e747c]">
                            Rest Rotation
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[#4c444b] text-xs">
                          <span>14 On Staggered Day-Off</span>
                          <span className="text-[10px] font-bold text-[#684000]">
                            2.0x OT if Called
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Mini Payroll Breakdown Widget */}
                    <div className="mt-2 p-4 rounded-xl bg-[#2b122e] text-white flex flex-col gap-2.5 tabular-nums">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#ffddb8]">
                          Current Cycle: Meskerem Run
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#ffddb8]">
                          <span className="material-symbols-outlined text-[14px]">
                            lock
                          </span>
                          <span>Calculated &amp; Locked</span>
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-white">
                        <div>
                          <div className="text-xs text-[#e1bae0]">Gross Payroll</div>
                          <div className="text-lg font-semibold text-white">
                            ETB 4,820,500
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-[#e1bae0]">PAYE Tax W/H</div>
                          <div className="text-lg font-semibold text-[#ffddb8]">
                            ETB 915,200
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-[#e1bae0]">
                            Pension (7% + 11%)
                          </div>
                          <div className="text-lg font-semibold text-white">
                            ETB 867,690
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-[#e1bae0]">Net Disbursed</div>
                          <div className="text-lg font-semibold text-[#fea619]">
                            ETB 3,037,610
                          </div>
                        </div>
                      </div>
                      <div className="pt-1.5 flex items-center justify-between text-[10px] font-bold text-[#e1bae0]">
                        <span>CBE, Awash &amp; Telebirr Export</span>
                        <span className="text-[#ffddb8]">100% Ready</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ENTERPRISE PROOF BAR / TRUST LOGOS */}
          <section className="w-full bg-[#fbf0fb] py-4">
            <div className="max-w-7xl mx-auto px-4 md:px-8 flex flex-col md:flex-row items-center justify-between gap-4 text-[#4c444b]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#7e747c]">
                Trusted by leading Ethiopian employers:
              </span>
              <div className="flex flex-wrap items-center gap-6 text-[#2b122e] text-lg font-semibold opacity-75">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#fea619]">
                    domain
                  </span>
                  <span>Delmela Trading</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#855300]">
                    shopping_cart
                  </span>
                  <span>Souk Supermarket</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#2b122e]">
                    hotel
                  </span>
                  <span>Addis Haven Hotels</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#fea619]">
                    local_shipping
                  </span>
                  <span>Red Sea Logistics PLC</span>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 2: 6-TILE CORE MODULE GRID */}
          <section className="w-full bg-[#fff7fd] py-12" id="modules">
            <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 space-y-8">
              <div className="flex flex-col items-center text-center space-y-2 max-w-3xl mx-auto">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e9dfea] text-xs font-semibold text-[#855300] uppercase tracking-wider">
                  <span className="material-symbols-outlined text-[16px]">widgets</span>
                  <span>Powerful by Default</span>
                </div>
                <h2 className="text-[26px] leading-[34px] md:text-[36px] md:leading-[44px] tracking-[-0.015em] text-[#2b122e] font-semibold">
                  Everything Addis Ababa operators need under one tenant
                </h2>
                <p className="text-base leading-6 text-[#4c444b]">
                  Built specifically to handle Ethiopian regulatory realities,
                  multi-location shift rotations, and localized banking payment rails.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="group p-6 rounded-2xl bg-white shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-[#f5ebf5] flex items-center justify-center text-[#2b122e] group-hover:bg-[#2b122e] group-hover:text-[#ffddb8] transition-colors">
                      <span className="material-symbols-outlined text-[28px]">
                        contact_phone
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-[#2b122e]">
                      1. People &amp; Onboarding
                    </h3>
                    <p className="text-sm leading-5 text-[#4c444b]">
                      Mandatory Ethiopian phone verification (+251), optional work
                      email, biometric badge ID mapping, legal entity assignment, and
                      signed labor contracts.
                    </p>
                  </div>
                  <div className="pt-4 flex items-center gap-2 text-[10px] font-bold text-[#855300] uppercase tracking-wider">
                    <span>+251 Verified ID &amp; Biometrics</span>
                    <span className="material-symbols-outlined text-[16px]">
                      arrow_forward
                    </span>
                  </div>
                </div>

                <div className="group p-6 rounded-2xl bg-white shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-[#f5ebf5] flex items-center justify-center text-[#2b122e] group-hover:bg-[#2b122e] group-hover:text-[#ffddb8] transition-colors">
                      <span className="material-symbols-outlined text-[28px]">
                        calendar_month
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-[#2b122e]">
                      2. Shifts &amp; Rest Days
                    </h3>
                    <p className="text-sm leading-5 text-[#4c444b]">
                      Dedicated native support for 8:00 AM – 12:00 PM half-day HR
                      shifts, retail split shifts, overnight hospital/security shifts,
                      and automated staggered weekly rest day rosters.
                    </p>
                  </div>
                  <div className="pt-4 flex items-center gap-2 text-[10px] font-bold text-[#855300] uppercase tracking-wider">
                    <span>8am–12pm Half-Days &amp; Rosters</span>
                    <span className="material-symbols-outlined text-[16px]">
                      arrow_forward
                    </span>
                  </div>
                </div>

                <div className="group p-6 rounded-2xl bg-white shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-[#f5ebf5] flex items-center justify-center text-[#2b122e] group-hover:bg-[#2b122e] group-hover:text-[#ffddb8] transition-colors">
                      <span className="material-symbols-outlined text-[28px]">
                        fingerprint
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-[#2b122e]">
                      3. Biometric &amp; Overtime
                    </h3>
                    <p className="text-sm leading-5 text-[#4c444b]">
                      Seamless ZKTeco &amp; Anviz device sync, grace periods, and Labor
                      Proclamation 1156/2019 calculations: 1.5x daytime, 1.75x night,
                      2.0x rest days, 2.5x holidays.
                    </p>
                  </div>
                  <div className="pt-4 flex items-center gap-2 text-[10px] font-bold text-[#855300] uppercase tracking-wider">
                    <span>ZKTeco Sync • Auto Multipliers</span>
                    <span className="material-symbols-outlined text-[16px]">
                      arrow_forward
                    </span>
                  </div>
                </div>

                <div className="group p-6 rounded-2xl bg-white shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-[#f5ebf5] flex items-center justify-center text-[#2b122e] group-hover:bg-[#2b122e] group-hover:text-[#ffddb8] transition-colors">
                      <span className="material-symbols-outlined text-[28px]">
                        payments
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-[#2b122e]">
                      4. ETB Payroll, PAYE &amp; Pension
                    </h3>
                    <p className="text-sm leading-5 text-[#4c444b]">
                      Native 0%–35% progressive Ethiopian tax withholding, statutory 7%
                      employee and 11% employer pension schemes, non-taxable transport
                      allowances, and bank batch sheets.
                    </p>
                  </div>
                  <div className="pt-4 flex items-center gap-2 text-[10px] font-bold text-[#855300] uppercase tracking-wider">
                    <span>POESSA/PSSSA • Bank Batch CSVs</span>
                    <span className="material-symbols-outlined text-[16px]">
                      arrow_forward
                    </span>
                  </div>
                </div>

                <div className="group p-6 rounded-2xl bg-white shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-[#f5ebf5] flex items-center justify-center text-[#2b122e] group-hover:bg-[#2b122e] group-hover:text-[#ffddb8] transition-colors">
                      <span className="material-symbols-outlined text-[28px]">
                        account_balance_wallet
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-[#2b122e]">
                      5. Service Charge Pools
                    </h3>
                    <p className="text-sm leading-5 text-[#4c444b]">
                      Weighted and point-based distribution models for restaurants,
                      lounges, and hotels. Transparent ledger with real-time
                      disbursement straight into monthly pay runs.
                    </p>
                  </div>
                  <div className="pt-4 flex items-center gap-2 text-[10px] font-bold text-[#855300] uppercase tracking-wider">
                    <span>Points Engine • Auto-Disburse</span>
                    <span className="material-symbols-outlined text-[16px]">
                      arrow_forward
                    </span>
                  </div>
                </div>

                <div className="group p-6 rounded-2xl bg-white shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-[#f5ebf5] flex items-center justify-center text-[#2b122e] group-hover:bg-[#2b122e] group-hover:text-[#ffddb8] transition-colors">
                      <span className="material-symbols-outlined text-[28px]">hub</span>
                    </div>
                    <h3 className="text-lg font-semibold text-[#2b122e]">
                      6. Multi-Branch Isolation
                    </h3>
                    <p className="text-sm leading-5 text-[#4c444b]">
                      Role-based branch permissions (Bole, Kazanchis, Piassa, Merkato,
                      Sarbet). Strict tenant safety rules guarantee local managers only
                      inspect their assigned personnel.
                    </p>
                  </div>
                  <div className="pt-4 flex items-center gap-2 text-[10px] font-bold text-[#855300] uppercase tracking-wider">
                    <span>Bole • Kazanchis • Merkato</span>
                    <span className="material-symbols-outlined text-[16px]">
                      arrow_forward
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 3: ALTERNATING 2-COLUMN FEATURE DEEP-DIVES */}
          <section className="w-full bg-[#fbf0fb] py-12 space-y-12">
            <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 space-y-12">
              {/* ROW A: Left Copy, Right Roster Matrix Card */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-6 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e9dfea] text-xs font-semibold text-[#855300] uppercase tracking-wider">
                    <span className="material-symbols-outlined text-[16px]">
                      schedule
                    </span>
                    <span>Shift Precision &amp; Attendance</span>
                  </div>
                  <h3 className="text-[26px] leading-[34px] md:text-[36px] md:leading-[44px] tracking-[-0.015em] text-[#2b122e] font-semibold">
                    Tame chaotic retail rosters and custom half-day office shifts
                  </h3>
                  <p className="text-base leading-6 text-[#4c444b]">
                    Multi-branch retail outlets like Souk Supermarket juggle split
                    shifts, weekend peak times, and rotating weekly rest days.
                    PulseHr solves the manual Excel nightmare by linking biometric
                    terminal punches directly to shift rosters.
                  </p>
                  <div className="space-y-2 pt-2 text-sm leading-5 text-[#1e1a21]">
                    <div className="flex items-start gap-3">
                      <span className="material-symbols-outlined text-[#fea619] mt-0.5">
                        check_circle
                      </span>
                      <p>
                        <strong>8:00 AM – 12:00 PM Half-Day Modules:</strong> Native
                        template for Saturday corporate and HR half-day blocks without
                        miscalculating full-time pay.
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="material-symbols-outlined text-[#fea619] mt-0.5">
                        check_circle
                      </span>
                      <p>
                        <strong>Dynamic Rest-Day Swapping:</strong> Keep supermarket
                        checkout lanes fully staffed with instant manager swaps that
                        update overtime rules automatically.
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="material-symbols-outlined text-[#fea619] mt-0.5">
                        check_circle
                      </span>
                      <p>
                        <strong>Grace Period Thresholds:</strong> Custom 5–15 minute
                        tolerance windows before marking tardiness or deducting
                        fractional hours.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="p-6 rounded-2xl bg-white shadow-xl space-y-4">
                    <div className="flex items-center justify-between pb-2">
                      <div>
                        <span className="text-[10px] font-bold text-[#7e747c] uppercase">
                          Weekly Schedule Matrix
                        </span>
                        <h4 className="text-lg font-semibold text-[#2b122e]">
                          Souk Supermarket • Bole Road Branch
                        </h4>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-[#ffddb8] text-[#2a1700] text-[10px] font-bold">
                        Live Synced
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="p-3 rounded-lg bg-[#fbf0fb] flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-[#1e1a21]">
                            Alemayehu Tadesse
                          </div>
                          <div className="text-[#4c444b]">
                            Head Cashier • Badge #1042
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-[#f5ebf5] text-[#4c444b] text-[10px] font-bold">
                            Mon–Fri: Shift A (9-6)
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#ffddb8] text-[#2a1700] text-[10px] font-bold">
                            Sat: Half-Day (8-12)
                          </span>
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-[#fbf0fb] flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-[#1e1a21]">
                            Bethlehem Kebede
                          </div>
                          <div className="text-[#4c444b]">
                            Inventory Supervisor • Badge #1088
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-[#e9dfea] text-[#855300] text-[10px] font-bold">
                            Wed: Scheduled Rest Day
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#f5ebf5] text-[#4c444b] text-[10px] font-bold">
                            Active Biometric
                          </span>
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-[#fbf0fb] flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-[#1e1a21]">
                            Dawit Mengistu
                          </div>
                          <div className="text-[#4c444b]">
                            Meat Counter Specialist • Badge #1120
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-[#fea619]/20 text-[#684000] text-[10px] font-bold shrink-0">
                          Rest Day Call-In (2.0x OT)
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 flex items-center justify-between text-[10px] font-bold text-[#4c444b]">
                      <span>Biometric Sync: ZKTeco SilkBio-101TC</span>
                      <span className="text-[#855300]">Zero Missing Punch Logs</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* ROW B: Left UI Card (Deep Plum Compliance Visualizer), Right Copy */}
              <div
                id="compliance"
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pt-6"
              >
                <div className="lg:col-span-6 order-2 lg:order-1">
                  <div className="p-6 rounded-2xl bg-[#2b122e] text-white shadow-2xl space-y-4 tabular-nums">
                    <div className="flex items-center justify-between pb-2">
                      <div>
                        <span className="text-[10px] font-bold text-[#ffddb8] uppercase">
                          Statutory Compliance Gauge
                        </span>
                        <h4 className="text-lg font-semibold text-white">
                          Ethiopian Tax &amp; Pension Engine
                        </h4>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-[#e9dfea]/20 text-[#ffddb8] text-[10px] font-bold">
                        Proclamation 1156/2019
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="text-[10px] font-bold text-[#e1bae0] uppercase tracking-wider">
                        Progressive PAYE Scale Auto-Applied
                      </div>
                      <div className="grid grid-cols-4 gap-2 text-center">
                        <div className="p-2 rounded bg-white/10">
                          <div className="text-lg font-semibold text-[#ffddb8]">0%</div>
                          <div className="text-[10px] font-bold text-[#e1bae0] mt-0.5">
                            0 – 600 ETB
                          </div>
                        </div>
                        <div className="p-2 rounded bg-white/10">
                          <div className="text-lg font-semibold text-white">15%</div>
                          <div className="text-[10px] font-bold text-[#e1bae0] mt-0.5">
                            1,651–3,200
                          </div>
                        </div>
                        <div className="p-2 rounded bg-white/10">
                          <div className="text-lg font-semibold text-white">25%</div>
                          <div className="text-[10px] font-bold text-[#e1bae0] mt-0.5">
                            5,251–7,800
                          </div>
                        </div>
                        <div className="p-2 rounded bg-white/10">
                          <div className="text-lg font-semibold text-[#fea619]">
                            35%
                          </div>
                          <div className="text-[10px] font-bold text-[#e1bae0] mt-0.5">
                            &gt; 10,900 ETB
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-white/5 space-y-2">
                      <div className="flex items-center justify-between text-[10px] font-bold text-[#ffddb8] uppercase tracking-wider">
                        <span>Pension Fund Contribution (POESSA / PSSSA)</span>
                        <span>Total: 18%</span>
                      </div>
                      <div className="w-full bg-[#e9dfea]/20 h-3 rounded-full overflow-hidden flex">
                        <div className="bg-[#fea619] h-full w-[38.8%]" />
                        <div className="bg-[#ffddb8] h-full w-[61.2%]" />
                      </div>
                      <div className="flex items-center justify-between text-xs text-[#e1bae0] pt-1">
                        <span>
                          Employee Deduction: <strong>7.0%</strong>
                        </span>
                        <span>
                          Employer Contribution: <strong>11.0%</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-lg bg-white/10 text-xs text-[#e1bae0]">
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-[#ffddb8] text-[20px]">
                          directions_bus
                        </span>
                        <span>Transport Allowance Cap Exemption</span>
                      </div>
                      <span className="text-sm font-semibold text-white">
                        ETB 2,200 Max Exemption
                      </span>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6 order-1 lg:order-2 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e9dfea] text-xs font-semibold text-[#855300] uppercase tracking-wider">
                    <span className="material-symbols-outlined text-[16px]">
                      gavel
                    </span>
                    <span>Compliance &amp; Tax Engine</span>
                  </div>
                  <h3 className="text-[26px] leading-[34px] md:text-[36px] md:leading-[44px] tracking-[-0.015em] text-[#2b122e] font-semibold">
                    Guaranteed Ethiopian Proclamation compliance on every pay slip
                  </h3>
                  <p className="text-base leading-6 text-[#4c444b]">
                    Leading import and distribution enterprises like Delmela Trading
                    handle dozens of warehouse staff, drivers, and sales agents across
                    Addis Ababa. Manual recalculation of complex tax tiers, pension
                    schemes, and overtime penalties risks severe ERCA audits.
                  </p>
                  <div className="space-y-2 pt-2 text-sm leading-5 text-[#1e1a21]">
                    <div className="flex items-start gap-3">
                      <span className="material-symbols-outlined text-[#fea619] mt-0.5">
                        check_circle
                      </span>
                      <p>
                        <strong>Automated 7-Tier Tax Schedule:</strong> Progressive PAYE
                        brackets from 0% up to 35% with exact statutory deduction
                        offsets calculated to the cent.
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="material-symbols-outlined text-[#fea619] mt-0.5">
                        check_circle
                      </span>
                      <p>
                        <strong>POESSA / PSSSA Pension Splitting:</strong> Auto-deduct
                        7% from employee gross and accrue 11% corporate contribution
                        with ready-to-file agency summary sheets.
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="material-symbols-outlined text-[#fea619] mt-0.5">
                        check_circle
                      </span>
                      <p>
                        <strong>One-Click Bank Batch Exports:</strong> Generate
                        pre-formatted disbursement files for Commercial Bank of
                        Ethiopia (CBE), Awash Bank, Bank of Abyssinia, and Telebirr
                        SuperApp.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 4: NUMBERED 3-STEP WORKFLOW BAND */}
          <section
            id="workflows"
            className="w-full bg-[#2b122e] text-white py-12"
          >
            <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 space-y-8">
              <div className="flex flex-col items-center text-center space-y-2 max-w-3xl mx-auto">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e9dfea]/20 text-xs font-semibold text-[#ffddb8] uppercase tracking-wider">
                  <span className="material-symbols-outlined text-[16px]">
                    sync_alt
                  </span>
                  <span>Streamlined Onboarding</span>
                </div>
                <h2 className="text-[26px] leading-[34px] md:text-[36px] md:leading-[44px] tracking-[-0.015em] text-white font-semibold">
                  How teams go from setup to payday in 3 clear steps
                </h2>
                <p className="text-base leading-6 text-[#e1bae0]">
                  Designed for rapid deployment across multi-unit enterprises in Addis
                  Ababa with no downtime.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-6 rounded-2xl bg-white/5 backdrop-blur-sm space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-[#fea619] text-[#2a1700] flex items-center justify-center text-[22px] font-bold tabular-nums">
                    01
                  </div>
                  <h3 className="text-lg font-semibold text-white">
                    Configure branches, shifts &amp; staff
                  </h3>
                  <p className="text-sm leading-5 text-[#e1bae0]">
                    Create locations (Bole, Kazanchis, Merkato), assign role-based
                    managers, configure custom 8am–12pm half-days, and bulk import
                    employee records via phone number or badge ID.
                  </p>
                  <div className="pt-2 text-[10px] font-bold text-[#ffddb8] uppercase tracking-wider">
                    Fast CSV / Excel Import
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-white/5 backdrop-blur-sm space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-[#fea619] text-[#2a1700] flex items-center justify-center text-[22px] font-bold tabular-nums">
                    02
                  </div>
                  <h3 className="text-lg font-semibold text-white">
                    Track biometric punches &amp; overtime
                  </h3>
                  <p className="text-sm leading-5 text-[#e1bae0]">
                    Connect local biometric devices or cloud punch logs. The system
                    continuously flags tardiness, reconciles rest days, and
                    calculates proclamation overtime tiers automatically.
                  </p>
                  <div className="pt-2 text-[10px] font-bold text-[#ffddb8] uppercase tracking-wider">
                    Real-time Anviz / ZKTeco Sync
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-white/5 backdrop-blur-sm space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-[#fea619] text-[#2a1700] flex items-center justify-center text-[22px] font-bold tabular-nums">
                    03
                  </div>
                  <h3 className="text-lg font-semibold text-white">
                    Run &amp; review ETB payroll
                  </h3>
                  <p className="text-sm leading-5 text-[#e1bae0]">
                    Preview net pay, progressive PAYE tax, 7%/11% pensions, and
                    service charges. Lock the cycle and generate bank-ready batch
                    transfer files for CBE, Awash, and Telebirr.
                  </p>
                  <div className="pt-2 text-[10px] font-bold text-[#ffddb8] uppercase tracking-wider">
                    Direct Bank Disbursal
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 5: HIGH-CONTRAST CLOSING CONVERSION CTA BANNER */}
          <section className="w-full bg-[#fff7fd] py-12">
            <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12">
              <div className="relative rounded-3xl bg-gradient-to-br from-[#2b122e] via-[#2d0f31] to-[#2b122e] text-white p-6 md:p-12 overflow-hidden shadow-2xl">
                <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#fea619]/20 blur-3xl pointer-events-none" />
                <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-[#735474]/20 blur-3xl pointer-events-none" />

                <div className="relative max-w-3xl mx-auto text-center flex flex-col items-center space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-[#2b122e]/80 flex items-center justify-center shadow-lg p-2">
                    <img
                      alt="PulseHr Golden Ribbon P Logo"
                      className="w-full h-full object-contain"
                      src="/logo.png"
                    />
                  </div>

                  <h2 className="text-[32px] leading-[40px] md:text-[48px] md:leading-[56px] tracking-[-0.02em] text-white font-bold">
                    Bring your workforce and payroll under one roof
                  </h2>

                  <p className="text-base leading-6 text-[#e1bae0] max-w-xl">
                    Join modern enterprises across Addis Ababa switching from
                    spreadsheets and disjointed fingerprint software to PulseHr.
                  </p>

                  <div className="pt-2 flex flex-col sm:flex-row items-center gap-4 w-full justify-center">
                    <Link
                      href={primaryHref}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-lg bg-[#fea619] hover:bg-[#ffb95f] text-[#2a1700] text-sm font-bold shadow-xl transition-all"
                    >
                      <span className="material-symbols-outlined text-[20px]">
                        dashboard
                      </span>
                      <span>Open Command Center</span>
                    </Link>
                    <Link
                      href="/login"
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-bold backdrop-blur-md transition-all"
                    >
                      <span className="material-symbols-outlined text-[20px]">
                        calendar_today
                      </span>
                      <span>Schedule Enterprise Walkthrough</span>
                    </Link>
                  </div>

                  <div className="pt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#ffddb8] font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px]">
                        check_circle
                      </span>
                      Multi-Tenant Isolation
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px]">
                        check_circle
                      </span>
                      Proclamation 1156/2019 Ready
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px]">
                        check_circle
                      </span>
                      CBE &amp; Telebirr Compatible
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* SECTION 6: MULTI-COLUMN FOOTER */}
      <footer className="w-full bg-[#2b122e] text-white py-8">
        <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-12 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center gap-2">
                <img
                  alt="PulseHr Golden Ribbon P Logo"
                  className="h-8 w-auto object-contain"
                  src="/logo.png"
                />
                <span className="text-lg font-semibold text-white">PulseHr</span>
              </div>
              <p className="text-sm leading-5 text-[#e1bae0] max-w-sm">
                Unified multi-tenant HRMS and payroll platform designed for
                multi-branch retail, hotel chains, trading companies, and
                corporate offices in Ethiopia.
              </p>
              <div className="flex items-center gap-2 text-[10px] font-bold text-[#ffddb8]">
                <span className="w-2 h-2 rounded-full bg-[#fea619]" />
                <span>All Addis Ababa Nodes Operational</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#ffddb8]">
                Platform
              </div>
              <ul className="space-y-2 text-xs text-[#e1bae0]">
                <li>
                  <Link href="/workspace" className="hover:text-white transition-colors">
                    Shifts &amp; Rosters
                  </Link>
                </li>
                <li>
                  <Link href="/attendance" className="hover:text-white transition-colors">
                    Biometric Sync (ZKTeco)
                  </Link>
                </li>
                <li>
                  <Link href="/payroll" className="hover:text-white transition-colors">
                    ETB Payroll Engine
                  </Link>
                </li>
                <li>
                  <Link href="/payroll" className="hover:text-white transition-colors">
                    Service Charge Pools
                  </Link>
                </li>
                <li>
                  <Link href="/organization" className="hover:text-white transition-colors">
                    Multi-Branch Isolation
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#ffddb8]">
                Operations
              </div>
              <ul className="space-y-2 text-xs text-[#e1bae0]">
                <li>
                  <a href="#modules" className="hover:text-white transition-colors">
                    Retail Chains (e.g. Souk)
                  </a>
                </li>
                <li>
                  <a href="#modules" className="hover:text-white transition-colors">
                    Hospitality &amp; Cafes
                  </a>
                </li>
                <li>
                  <a href="#compliance" className="hover:text-white transition-colors">
                    Trading &amp; Logistics
                  </a>
                </li>
                <li>
                  <a href="#workflows" className="hover:text-white transition-colors">
                    Corporate Headquarters
                  </a>
                </li>
                <li>
                  <a href="#modules" className="hover:text-white transition-colors">
                    Warehouse Attendance
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#ffddb8]">
                Compliance
              </div>
              <ul className="space-y-2 text-xs text-[#e1bae0]">
                <li>
                  <a href="#compliance" className="hover:text-white transition-colors">
                    Labor Proclamation 1156/2019
                  </a>
                </li>
                <li>
                  <a href="#compliance" className="hover:text-white transition-colors">
                    PAYE Tax Brackets (0%–35%)
                  </a>
                </li>
                <li>
                  <a href="#compliance" className="hover:text-white transition-colors">
                    Pension 7% &amp; 11% POESSA
                  </a>
                </li>
                <li>
                  <a href="#compliance" className="hover:text-white transition-colors">
                    CBE Batch File Structure
                  </a>
                </li>
                <li>
                  <a href="#compliance" className="hover:text-white transition-colors">
                    Telebirr Payroll Export
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#e1bae0]">
            <div>
              © 2025 PulseHr Technologies PLC. Addis Ababa, Ethiopia. All rights
              reserved.
            </div>
            <div className="flex items-center gap-6">
              <span className="inline-flex items-center gap-1.5 text-[#ffddb8] font-semibold">
                <span className="material-symbols-outlined text-[14px]">
                  shield
                </span>
                <span>256-Bit Financial Encryption</span>
              </span>
              <span>Bole Subcity, Woreda 03</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
