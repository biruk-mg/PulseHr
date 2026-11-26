import type { Metadata } from "next";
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
