export const crearEnlaceWhatsApp = (mensaje) => `https://wa.me/5491134324675?text=${encodeURIComponent(mensaje)}`;

export const SOCIAL_LINKS = {
  instagram: 'https://www.instagram.com/moli.cell/',
  facebook: 'https://www.facebook.com/Molicell2026/',
  whatsapp: crearEnlaceWhatsApp('Hola Moli-Cell! Tengo una consulta.'),
};
