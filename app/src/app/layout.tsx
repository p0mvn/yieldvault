import type { Metadata } from "next";
import "./globals.css";
import WalletProvider from "@/components/WalletProvider";
import WalletButton from "@/components/WalletButton";
import Link from "next/link";
import { NETWORK } from "@/lib/config";

export const metadata: Metadata = {
  title: "YieldVault",
  description: "Deposit funds and earn yield from Kamino Lending",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-vault-bg">
        <WalletProvider>
          <div className="min-h-screen flex flex-col">
            {/* Header */}
            <header className="border-b border-vault-border bg-vault-card/50 backdrop-blur-sm sticky top-0 z-50">
              <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
                <div className="flex items-center gap-8">
                  <Link href="/" className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-vault-accent flex items-center justify-center">
                      <span className="text-vault-bg font-bold text-lg">Y</span>
                    </div>
                    <span className="font-semibold text-lg">YieldVault</span>
                  </Link>
                  <nav className="hidden sm:flex items-center gap-6">
                    <Link
                      href="/"
                      className="text-vault-muted hover:text-vault-text transition-colors"
                    >
                      Deposit
                    </Link>
                    <Link
                      href="/admin"
                      className="text-vault-muted hover:text-vault-text transition-colors"
                    >
                      Admin
                    </Link>
                  </nav>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-xs px-2 py-1 rounded bg-vault-border text-vault-muted uppercase">
                    {NETWORK}
                  </span>
                  <WalletButton />
                </div>
              </div>
            </header>

            {/* Main content */}
            <main className="flex-1">{children}</main>

            {/* Footer */}
            <footer className="border-t border-vault-border py-6">
              <div className="max-w-6xl mx-auto px-4 text-center text-vault-muted text-sm">
                YieldVault - Earn yield through Kamino Lending
              </div>
            </footer>
          </div>
        </WalletProvider>
      </body>
    </html>
  );
}


