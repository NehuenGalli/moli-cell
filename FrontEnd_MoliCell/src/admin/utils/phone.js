// Teléfonos argentinos para links de WhatsApp.
// WhatsApp necesita el número completo en formato internacional: 54 + 9 + área + número.

/**
 * "11 2345-6789" → "5491123456789"
 * "011 15 2345-6789" → "5491123456789"
 * "+54 9 11 2345 6789" → "5491123456789"
 * Devuelve '' si no hay suficientes dígitos.
 */
export function toWhatsAppNumber(phone) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 8) return '';

  if (digits.startsWith('54')) {
    digits = digits.slice(2);
    if (digits.startsWith('9')) digits = digits.slice(1);
  }
  if (digits.startsWith('0')) digits = digits.slice(1);

  // Formato viejo con 15 después del código de área: 11 15 2345 6789 → 11 2345 6789.
  // Para áreas de 2, 3 o 4 dígitos el total sin el 15 debe quedar en 10.
  if (digits.length === 12) {
    for (const areaLength of [2, 3, 4]) {
      if (digits.slice(areaLength, areaLength + 2) === '15') {
        digits = digits.slice(0, areaLength) + digits.slice(areaLength + 2);
        break;
      }
    }
  }

  return `549${digits}`;
}

/** Link de WhatsApp con mensaje opcional. Devuelve null si el teléfono no sirve. */
export function whatsAppLink(phone, message = '') {
  const number = toWhatsAppNumber(phone);
  if (!number) return null;
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${number}${text}`;
}
