import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Reconcile — Bank ↔ QuickBooks",
  description:
    "Reconcile bank statements against QuickBooks Online exports and export unreconciled items. Base currency: SGD.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div className="min-h-screen">
          <header className="border-b border-line bg-canvas">
            <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
              <div className="flex items-baseline gap-3">
                <span className="text-base font-semibold tracking-tight text-slate-900">
                  Reconcile
                </span>
                <span className="text-xs text-slate-400">
                  Bank statements ↔ QuickBooks Online
                </span>
              </div>
              <span className="rounded border border-line px-2 py-0.5 text-xs font-medium text-slate-500">
                Base currency: {process.env.NEXT_PUBLIC_BASE_CURRENCY || "SGD"}
              </span>
            </div>
          </header>
          <main className="mx-auto max-w-7xl px-6 py-6">{children}</main>
        </div>
      </body>
    </html>
  );
}
