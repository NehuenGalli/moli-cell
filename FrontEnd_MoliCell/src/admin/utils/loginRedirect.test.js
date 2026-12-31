import { describe, expect, it } from 'vitest';
import { destinoSeguro, urlLoginConRetorno } from './loginRedirect';

describe('loginRedirect', () => {
  it.each([
    ['/admin/ventas', '/admin/ventas'],
    ['/admin/ventas?page=2#fila', '/admin/ventas?page=2#fila'],
    [null, '/admin'],
    ['', '/admin'],
    ['/catalogo', '/admin'],
    ['/administrador', '/admin'],
    ['/admin/../catalogo', '/admin'],
    ['/admin/login?volver=/admin/ventas', '/admin'],
    ['https://otro-sitio.com/admin', '/admin'],
    ['//otro-sitio.com/admin', '/admin'],
    ['/\\otro-sitio.com/admin', '/admin'],
    ['javascript:alert(1)', '/admin'],
  ])('destinoSeguro(%s) → %s', (entrada, esperado) => {
    expect(destinoSeguro(entrada)).toBe(esperado);
  });

  it('arma la URL de login recordando la página pedida', () => {
    expect(urlLoginConRetorno({ pathname: '/admin' })).toBe('/admin/login');
    expect(urlLoginConRetorno({ pathname: '/admin/ventas', search: '?page=2' }))
      .toBe('/admin/login?volver=%2Fadmin%2Fventas%3Fpage%3D2');
  });
});
