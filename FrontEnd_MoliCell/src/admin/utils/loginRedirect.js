const LOGIN_PATH = '/admin/login';
const PANEL_PATH = '/admin';

// Solo se aceptan rutas internas del panel: el valor viene de la URL y no debe
// poder usarse para mandar al administrador a otro sitio.
export const destinoSeguro = (destino) => {
  if (typeof destino !== 'string') return PANEL_PATH;
  try {
    const url = new URL(destino, window.location.origin);
    const esDelPanel = url.pathname === PANEL_PATH || url.pathname.startsWith(`${PANEL_PATH}/`);
    if (url.origin !== window.location.origin || !esDelPanel || url.pathname.startsWith(LOGIN_PATH)) {
      return PANEL_PATH;
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return PANEL_PATH;
  }
};

export const urlLoginConRetorno = ({ pathname, search = '', hash = '' }) => {
  const destino = destinoSeguro(`${pathname}${search}${hash}`);
  return destino === PANEL_PATH ? LOGIN_PATH : `${LOGIN_PATH}?volver=${encodeURIComponent(destino)}`;
};
