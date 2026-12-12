// crypto.randomUUID is missing on non-secure origins; getRandomValues is not.
export const newUuid = (): string => {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40; // version 4 (index 6 exists: the array has 16 bytes)
  b[8] = (b[8]! & 0x3f) | 0x80; // RFC 4122 variant (index 8 exists)
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
