/** Bigger than any screen shows it, even zoomed in. */
const LONGEST_SIDE = 2400;

const isHeic = (file: File) => /hei[cf]$/i.test(file.type) || /\.hei[cf]$/i.test(file.name);

/**
 * Gets a photo ready for the shop: the right way up, no bigger than it needs
 * to be, and a JPEG every browser can show. Drawing it afresh also leaves
 * behind what the camera wrote in the file, such as where it was taken.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  const picture = await open(file);
  const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't draw pictures.");
  context.fillStyle = "#f7f7f3"; // paper, behind anything see-through
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't save the picture."))), "image/jpeg", 0.9),
  );
}

async function open(file: File): Promise<ImageBitmap | HTMLCanvasElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch (error) {
    if (!isHeic(file)) throw error;
    return openHeic(file);
  }
}

/** iPhone photos, which only Safari can open by itself. */
async function openHeic(file: File) {
  // This build carries its own decoder, so there's nothing extra to host.
  const { default: libheif } = await import("libheif-js/wasm-bundle");
  const [image] = new libheif.HeifDecoder().decode(new Uint8Array(await file.arrayBuffer()));
  if (!image) throw new Error("Couldn't read this HEIC file.");

  const canvas = document.createElement("canvas");
  canvas.width = image.get_width();
  canvas.height = image.get_height();
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't draw pictures.");
  const pixels = context.createImageData(canvas.width, canvas.height);
  await new Promise<void>((resolve, reject) =>
    image.display(pixels, (done) => (done ? resolve() : reject(new Error("Couldn't read this HEIC file.")))),
  );
  context.putImageData(pixels, 0, 0);
  return canvas;
}
