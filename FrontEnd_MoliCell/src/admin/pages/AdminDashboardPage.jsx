import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, ChevronRight, ClipboardList, Package, Plus, Users, Wrench } from 'lucide-react';
import { useAdminAuth } from '../context/useAdminAuth';
import { fetchAdminDeudas, fetchAdminResumen } from '../services/adminApi';
import { Button, ErrorBanner, Loading, PageHeader, StatusBadge, Thumb, TwoLines } from '../ui/kit';
import { useIsMobile } from '../ui/useMediaQuery';
import { capitalize, formatDate, greeting, money } from '../utils/format';
import { stockLabel, stockLevel } from '../utils/stock';
import './AdminDashboardPage.css';

const number = (value) => Number(value || 0).toLocaleString('es-AR');

function Todo({ to, icon: Icon, label, hint, value }) {
  return (
    <Link to={to} className="home-todo">
      <span className="bubble" aria-hidden="true"><Icon size={19} /></span>
      <span className="txt"><strong>{label}</strong><small className="adm-small">{hint}</small></span>
      <span className="value adm-num">{value}</span>
      <ChevronRight size={18} className="adm-muted" aria-hidden="true" />
    </Link>
  );
}

export default function AdminDashboardPage() {
  const { adminUser } = useAdminAuth();
  const isMobile = useIsMobile();
  const [summary, setSummary] = useState(null);
  const [owed, setOwed] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setSummary(await fetchAdminResumen());
      setError('');
    } catch (err) {
      setError(err.message || 'Revisá la conexión a internet y probá de nuevo.');
      return;
    }
    // El saldo de deudores no frena el resto si falla.
    try {
      const debts = await fetchAdminDeudas({ estado: 'activas', page: 1, limit: 1 });
      setOwed(Number(debts?.resumen?.total_pendiente) || 0);
    } catch {
      setOwed(null);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const today = capitalize(new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''));
  const repairs = summary?.reparaciones_recientes || [];
  const lowStock = summary?.alertas_stock || [];

  return (
    <div className="adm-page">
      <PageHeader title={greeting(adminUser)}><span className="adm-muted">{today}</span></PageHeader>

      {error ? (
        <ErrorBanner title="No se pudo cargar el inicio" message={error} onRetry={load} />
      ) : !summary ? (
        <Loading label="Preparando tu resumen…" rows={6} />
      ) : (
        <>
          <div className="home-row top">
            <section className="home-today" aria-label="Ventas de hoy">
              <div>
                <h2>Ventas de hoy</h2>
                <p className="amount adm-num">{money(summary.ventas_hoy_monto)}</p>
                <Link to="/admin/ventas">{number(summary.ventas_hoy_cantidad)} {Number(summary.ventas_hoy_cantidad) === 1 ? 'venta registrada' : 'ventas registradas'}</Link>
              </div>
              <div className="adm-row">
                <Button tone="lime" size="lg" icon={Plus} to="/admin/ventas/nueva">Nueva venta</Button>
                <Button tone="on-dark" size="lg" icon={Banknote} to="/admin/ventas/nueva?modo=libre">Venta libre</Button>
              </div>
            </section>

            <section className="adm-card" aria-label="Para resolver">
              <div className="adm-card-head home-todo-head"><h2>Para resolver</h2></div>
              <Todo to="/admin/pedidos" icon={ClipboardList} label="Pedidos pendientes" hint="Por preparar o entregar" value={number(summary.pedidos_pendientes)} />
              <Todo to="/admin/reparaciones" icon={Wrench} label="Equipos en el taller" hint="Órdenes activas" value={number(summary.reparaciones_activas)} />
              <Todo to="/admin/productos?stock=bajo" icon={Package} label="Productos con stock bajo" hint={`De ${number(summary.productos_activos)} activos`} value={number(summary.productos_stock_bajo)} />
              <Todo to="/admin/deudores" icon={Users} label="Por cobrar" hint="Saldo de deudores" value={owed === null ? '—' : money(owed)} />
            </section>
          </div>

          <div className="home-row bottom">
            <section className="adm-card" aria-label="Últimos equipos ingresados">
              <div className="adm-card-head"><h2>Últimos equipos ingresados</h2><Link className="adm-link" to="/admin/reparaciones">Ver todos</Link></div>
              {repairs.length === 0 ? (
                <p className="adm-muted">Todavía no hay órdenes cargadas.</p>
              ) : isMobile ? (
                <ul className="adm-mlist" style={{ padding: 0 }}>
                  {repairs.map((repair) => (
                    <li key={repair.id}>
                      <Link to={`/admin/reparaciones?orden=${repair.id}`} className="adm-mrow">
                        <span className="txt"><strong>{repair.cliente_nombre || 'Sin cliente'}</strong><small>{repair.dispositivo}</small></span>
                        <StatusBadge status={repair.estado} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <table className="adm-table plain">
                  <thead><tr><th scope="col" style={{ width: '32%' }}>Cliente</th><th scope="col" style={{ width: '32%' }}>Equipo</th><th scope="col" style={{ width: '14%' }}>Ingreso</th><th scope="col" className="r">Estado</th></tr></thead>
                  <tbody>
                    {repairs.map((repair) => (
                      <tr key={repair.id}>
                        <td><TwoLines title={repair.cliente_nombre || 'Sin cliente'} sub={repair.codigo_seguimiento} /></td>
                        <td>{repair.dispositivo || '—'}</td>
                        <td className="adm-num">{formatDate(repair.creado_en, { withYear: false })}</td>
                        <td className="r"><StatusBadge status={repair.estado} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="adm-card" aria-label="Stock por reponer">
              <div className="adm-card-head"><h2>Stock por reponer</h2><Link className="adm-link" to="/admin/productos?stock=bajo">Ver todo</Link></div>
              {lowStock.length === 0 ? (
                <p className="adm-muted">El inventario está al día.</p>
              ) : (
                <ul className="home-stock">
                  {lowStock.map((product) => (
                    <li key={product.id}>
                      <Thumb src={product.img_url} size={42} />
                      <span className="txt"><strong>{product.name}</strong><span className="adm-small">{product.categorias?.[0]?.name || 'Sin categoría'}</span></span>
                      <span className={`adm-badge ${stockLevel(product.stock) === 'out' ? 'danger' : 'warning'}`}>{stockLabel(product.stock)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
