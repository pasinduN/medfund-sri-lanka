// Turns a phone photo (often 3–5 MB) into a small JPEG before it is saved.
// Drawing it again also drops the hidden details phones store in photos (EXIF), like the
// GPS location where it was taken, so a patient's home address never leaks.
// TODO: with the backend, upload the file to storage and keep only its URL

export const MAX_PHOTO_BYTES = 8_000_000;
// Medicine photos stay small; prescriptions keep more detail so the pharmacist can read them
export const PHOTO_SIZES = {
  medicine: { maxSide: 600, quality: 0.8 },
  prescription: { maxSide: 1400, quality: 0.85 },
  patient: { maxSide: 900, quality: 0.82 },
};

// Throws an i18n key the form can show
export async function shrinkPhoto(file, { maxSide, quality } = PHOTO_SIZES.medicine) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("photo_err_type");
  if (file.size > MAX_PHOTO_BYTES) throw new Error("photo_err_size");

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  // white behind see-through PNGs, since JPEG has no transparency
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", quality);
}