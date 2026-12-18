import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { Navbar } from "@/components/Navbar";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "FINFORGE | AI + Blockchain Smart Lending Verification",
  description:
    "Pre-disbursement loan terms integrity verification with deterministic 3-way KFS verification, AI risk scoring, IPFS pinning, and EVM smart-contract enforcement.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${jetbrains.variable}`}>
      <body className="min-h-screen bg-[#050816] font-sans text-slate-100 antialiased selection:bg-cyan-500/30 selection:text-cyan-200">
        <AuthProvider>
          <div className="relative min-h-screen overflow-x-hidden bg-radial-glow">
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-0 bg-grid-pattern bg-[size:48px_48px] opacity-30"
            />
            <Navbar />
            <main className="relative z-10">{children}</main>
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
