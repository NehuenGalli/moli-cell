// Colores de estado compartidos por todo el panel.

const STATUS_TONES = {
  pendiente: 'info',
  'en proceso': 'warning',
  preparado: 'warning',
  parcial: 'warning',
  listo: 'success',
  entregado: 'success',
  pagada: 'success',
  pagado: 'success',
  cancelado: 'neutral',
  cancelada: 'neutral',
  vencida: 'danger',
  eliminado: 'danger',
};

export function statusTone(status) {
  return STATUS_TONES[String(status || '').trim().toLowerCase()] || 'neutral';
}
