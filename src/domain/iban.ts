/**
 * ISO 13616 IBAN Validator (MOD-97 check digit algorithm)
 */
export function validateIBAN(iban: string): { valid: boolean; country?: string; reason?: string } {
  const cleaned = iban.replace(/[\s-]/g, "").toUpperCase();
  if (cleaned.length < 15 || cleaned.length > 34) {
    return { valid: false, reason: "Invalid length" };
  }

  const country = cleaned.substring(0, 2);
  if (!/^[A-Z]{2}$/.test(country)) {
    return { valid: false, reason: "Invalid country code" };
  }

  // Move first 4 characters to the end
  const rearranged = cleaned.substring(4) + cleaned.substring(0, 4);

  // Convert letters to numbers: A = 10, B = 11, ..., Z = 35
  let numeric = "";
  for (let i = 0; i < rearranged.length; i++) {
    const code = rearranged.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      numeric += (code - 55).toString();
    } else if (code >= 48 && code <= 57) {
      numeric += rearranged[i];
    } else {
      return { valid: false, reason: "Invalid characters in IBAN" };
    }
  }

  // MOD-97 check using piece-wise division to prevent integer overflow
  let remainder = 0;
  for (let i = 0; i < numeric.length; i += 7) {
    const block = remainder.toString() + numeric.substring(i, Math.min(i + 7, numeric.length));
    remainder = parseInt(block, 10) % 97;
  }

  if (remainder !== 1) {
    return { valid: false, country, reason: "Checksum failure (MOD-97 remainder != 1)" };
  }

  return { valid: true, country };
}
