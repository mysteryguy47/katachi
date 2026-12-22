import { z } from "zod";
import { endSession, isAuthConfigured, startSession } from "@/lib/auth/session";
import { isSameOrigin } from "@/lib/same-origin";

const input = z.object({ idToken: z.string().min(1) });

export async function POST(request: Request) {
  if (!isAuthConfigured) return Response.json({ error: "Sign-in isn’t open yet." }, { status: 503 });
  if (!isSameOrigin(request)) return Response.json({ error: "Not allowed." }, { status: 403 });

  const body = input.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Something’s missing." }, { status: 400 });
  try {
    await startSession(body.data.idToken);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Couldn't start a session:", error);
    return Response.json({ error: "We couldn’t sign you in. Please try again." }, { status: 401 });
  }
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "Not allowed." }, { status: 403 });
  await endSession();
  return Response.json({ ok: true });
}
