import QRCode from "qrcode";

/** A black-on-white QR code for a link, as an image URL. */
export function qrImage(url: string, width: number, margin = 1): Promise<string> {
  return QRCode.toDataURL(url, { margin, width, color: { dark: "#0b0b0c", light: "#ffffff" } });
}
