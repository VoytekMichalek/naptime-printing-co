import { fileTypeFromFile } from "file-type";
import { open } from "node:fs/promises";
import { extname } from "node:path";
import sharp from "sharp";
import { HttpError } from "../../lib/errors.js";
export async function inspectFile(
  file: Express.Multer.File,
  imagesOnly: boolean,
) {
  const extension = extname(file.originalname).toLowerCase();
  const kind = await fileTypeFromFile(file.path);
  if (
    [".jpg", ".jpeg", ".png", ".webp"].includes(extension) &&
    kind &&
    ["image/jpeg", "image/png", "image/webp"].includes(kind.mime)
  ) {
    if (file.size > 20 * 1024 * 1024)
      throw new HttpError(400, "Photos must be 20 MB or smaller.");
    const preview = await sharp(file.path, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer();
    return { contentType: kind.mime, preview };
  }
  if (imagesOnly) throw new HttpError(400, "Choose a JPEG, PNG or WebP photo.");
  const handle = await open(file.path, "r");
  try {
    const header = Buffer.alloc(512);
    const { bytesRead } = await handle.read(header, 0, 512, 0);
    if (
      extension === ".3mf" &&
      header.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))
    )
      return { contentType: "application/octet-stream", preview: null };
    if (
      extension === ".stl" &&
      ((bytesRead >= 84 && 84 + header.readUInt32LE(80) * 50 === file.size) ||
        header.toString("utf8", 0, bytesRead).trimStart().startsWith("solid"))
    )
      return { contentType: "application/octet-stream", preview: null };
    throw new HttpError(
      400,
      "Supported files are JPEG, PNG, WebP, 3MF and STL. The file content must match its type.",
    );
  } finally {
    await handle.close();
  }
}
