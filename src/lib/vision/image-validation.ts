const DEFAULT_MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const signatures = {
  "image/jpeg": [0xff, 0xd8, 0xff],
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/gif": [0x47, 0x49, 0x46, 0x38],
  "image/webp": [0x52, 0x49, 0x46, 0x46],
} as const;

export type SupportedImageMimeType = keyof typeof signatures;

function matchesSignature(bytes: Uint8Array, signature: readonly number[]) {
  return signature.every((value, index) => bytes[index] === value);
}

export function getVisionMaxFileBytes() {
  const configured = Number(
    process.env.VISION_MAX_FILE_BYTES ?? DEFAULT_MAX_IMAGE_BYTES,
  );

  return Number.isInteger(configured) && configured > 0
    ? configured
    : DEFAULT_MAX_IMAGE_BYTES;
}

export function validateImageUpload(input: {
  bytes: Uint8Array;
  mimeType: string;
  size: number;
  maxBytes?: number;
}): SupportedImageMimeType {
  const maxBytes = input.maxBytes ?? getVisionMaxFileBytes();

  if (input.size <= 0 || input.bytes.length === 0) {
    throw new Error("Image is empty");
  }

  if (input.size > maxBytes) {
    throw new Error(`Image is too large; maximum size is ${maxBytes} bytes`);
  }

  if (!(input.mimeType in signatures)) {
    throw new Error(`Unsupported image MIME type: ${input.mimeType}`);
  }

  const mimeType = input.mimeType as SupportedImageMimeType;

  if (!matchesSignature(input.bytes, signatures[mimeType])) {
    throw new Error("Image content does not match the declared MIME type");
  }

  if (
    mimeType === "image/webp" &&
    String.fromCharCode(...input.bytes.slice(8, 12)) !== "WEBP"
  ) {
    throw new Error("Image content does not match the declared MIME type");
  }

  return mimeType;
}
