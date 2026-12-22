import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav } from "@/components/admin/admin-nav";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Logo } from "@/components/logo";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Katachi admin" },
  robots: { index: false },
};

/** Next can show a page without this layout, so each page checks for itself too. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="mx-auto w-full max-w-5xl flex-1 px-5 pb-28 sm:px-8">
      <header className="border-b border-line">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link href="/admin" aria-label="Admin, today" className="flex h-11 items-center">
            <Logo />
          </Link>
          <div className="flex items-center gap-4 whitespace-nowrap sm:gap-5">
            <Link href="/" className="tap text-[15px] text-ink-soft underline underline-offset-4 hover:text-ink">
              Shop
            </Link>
            <SignOutButton redirectTo="/admin/login" />
          </div>
        </div>
        <AdminNav />
      </header>
      <main className="pt-10 sm:pt-14">{children}</main>
    </div>
  );
}
