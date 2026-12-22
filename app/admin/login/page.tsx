import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignInPanel } from "@/components/auth/sign-in-panel";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Logo } from "@/components/logo";
import { getSessionUser, isAdminRequest, isAuthConfigured } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Admin sign-in", robots: { index: false } };

export default async function AdminLoginPage() {
  if (await isAdminRequest()) redirect("/admin");
  const user = await getSessionUser();

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-16">
      <Link href="/" aria-label="Katachi, home" className="mb-12 self-start">
        <Logo />
      </Link>
      {user ? (
        <>
          <h1 className="font-display text-3xl leading-tight">This account can&rsquo;t open the admin.</h1>
          <p className="mt-4 break-words leading-relaxed text-ink-soft">
            You&rsquo;re signed in as {user.email}. If you run the shop, sign out and come back with Google, using the
            account that was made an admin.
          </p>
          <p className="mt-7 flex gap-6">
            <SignOutButton redirectTo="/admin/login" className="text-base" />
            <Link href="/" className="tap text-base text-ink-soft underline underline-offset-4 hover:text-ink">
              Go to the shop
            </Link>
          </p>
        </>
      ) : isAuthConfigured ? (
        <>
          <h1 className="sr-only">Katachi admin</h1>
          <SignInPanel redirectTo="/admin" />
        </>
      ) : (
        <p className="leading-relaxed">Sign-in isn&rsquo;t connected yet, so the admin stays shut.</p>
      )}
    </main>
  );
}
