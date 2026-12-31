const LADO_MAXIMO = 1600;
const PESO_SIN_TOCAR = 1024 * 1024;
const TIPOS_ADMITIDOS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/**
 * Achica las fotos pesadas antes de subirlas: el backend acepta hasta 3 MB y una
 * foto de celular suele superarlos. Si el navegador no puede leerla, va como está.
 */
export async function prepararFoto(file) {
  if (file.size <= PESO_SIN_TOCAR && TIPOS_ADMITIDOS.includes(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    const ctx = canvas.getContext('2d');
    // JPEG no tiene transparencia: sin esto, un PNG recortado quedaría con fondo negro.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    return blob ? new File([blob], 'foto.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file;
  }
}
