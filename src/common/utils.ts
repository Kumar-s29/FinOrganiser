export function extractInvoiceNumber(text: string): string | null {
  if (!text) return null;
  // Examples it catches: "Invoice #1234", "INV-2025-09", "Bill: ABC-77"
  const m = text.match(/(?:invoice|inv|bill)[\s:#!-]*([A-Z0-9-]+)/i);
  return m?.[1] ?? null;
}

export function sanitizeFilename(name: string) {
  return name.replace(/[\/\\:*?"<>|]+/g, '_').slice(0, 180);
}
