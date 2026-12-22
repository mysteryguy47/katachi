import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { isAdminRequest } from "@/lib/auth/session";
import { getBlobToken } from "@/lib/blob/token";

const MB = 1024 * 1024;

/**
 * Lets the owner's browser put one photo or video straight into storage. The
 * file never passes through here: Vercel stops anything over 4.5 MB.
 */
export async function POST(request: Request) {
  const token = getBlobToken();
  if (!token) return Response.json({ error: "Photo storage isn’t connected yet." }, { status: 503 });
  try {
    const answer = await handleUpload({
      body: (await request.json()) as HandleUploadBody,
      request,
      token,
      onBeforeGenerateToken: async (_path, kind) => {
        if (!(await isAdminRequest())) throw new Error("Not signed in as an admin.");
        return kind === "video"
          ? { allowedContentTypes: ["video/mp4", "video/quicktime"], maximumSizeInBytes: 100 * MB, addRandomSuffix: true }
          : { allowedContentTypes: ["image/jpeg"], maximumSizeInBytes: 10 * MB, addRandomSuffix: true };
      },
    });
    return Response.json(answer);
  } catch (error) {
    console.error("Couldn't start an upload:", error);
    return Response.json({ error: "This upload wasn’t allowed." }, { status: 400 });
  }
}
