import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Banknote,
  ClipboardList,
  ExternalLink,
  House,
  LogOut,
  Menu,
  Package,
  Plus,
  Receipt,
  Tags,
  TrendingUp,
  Users,
  WalletCards,
  Wrench,
} from 'lucide-react';
import { useAdminAuth } from '../context/useAdminAuth';
import { ConfirmProvider, ToastProvider } from '../ui/FeedbackProviders';
import { ErrorBanner, IconButton } from '../ui/kit';
import Panel from '../ui/Panel';
import { useDismiss } from '../ui/usePanel';
import { greeting } from '../utils/format';
import logo from '../../assets/logo-molicell.webp';
import '../ui/admin.css';

const SECTIONS = [
  { to: '/admin', label: 'Inicio', icon: House, end: true },
  { to: '/admin/ventas', label: 'Ventas', icon: Receipt },
  { to: '/admin/reparaciones', label: 'Técnico', title: 'Servicio técnico', icon: Wrench },
  { to: '/admin/productos', label: 'Productos', icon: Package },
  { to: '/admin/pedidos', label: 'Pedidos', icon: ClipboardList },
  { to: '/admin/categorias-marcas', label: 'Categorías', title: 'Categorías y marcas', icon: Tags },
  { to: '/admin/gastos', label: 'Gastos', icon: WalletCards },
  { to: '/admin/deudores', label: 'Deudores', icon: Users },
  { to: '/admin/ganancias', label: 'Ganancias', icon: TrendingUp },
];

const CREATE = [
  { to: '/admin/reparaciones?nueva=1', label: 'Orden de reparación', hint: 'Ingresar un equipo', icon: Wrench },
  { to: '/admin/pedidos?nuevo=1', label: 'Pedido', hint: 'Para enviar o retirar', icon: ClipboardList },
  { to: '/admin/productos?nuevo=1', label: 'Producto', hint: 'Con fotos y precio', icon: Package },
  { to: '/admin/gastos?nuevo=1', label: 'Gasto', hint: 'Plata que salió', icon: WalletCards },
  { to: '/admin/deudores?nueva=1', label: 'Deuda', hint: 'Lo que te quedan debiendo', icon: Users },
];

const NEW_SALE = '/admin/ventas/nueva';
const FREE_SALE = '/admin/ventas/nueva?modo=libre';

const titleOf = (pathname) => {
  const section = SECTIONS.find((item) => item.to === pathname) || SECTIONS.find((item) => !item.end && pathname.startsWith(item.to));
  return section?.title || section?.label || 'Panel';
};

function CreateItem({ to, icon: Icon, label, hint, lime, onClick, replace }) {
  return (
    <Link to={to} replace={replace} className="adm-item" onClick={onClick}>
      <span className={`bubble ${lime ? 'lime' : ''}`} style={{ flex: 'none' }} aria-hidden="true"><Icon size={19} /></span>
      <span>{label}{hint && <small>{hint}</small>}</span>
    </Link>
  );
}

/** Menú lateral de escritorio. */
function Rail({ user, onLogout, isLoggingOut }) {
  const [menu, setMenu] = useState(null);
  const createRef = useDismiss(menu === 'create', () => setMenu(null));
  const accountRef = useDismiss(menu === 'account', () => setMenu(null));
  const toggle = (name) => setMenu((current) => (current === name ? null : name));
  const close = () => setMenu(null);
  const name = user?.nombre || 'Administrador';
  const initial = (user?.nombre || user?.email || 'M').charAt(0).toUpperCase();

  return (
    <aside className="adm-rail" aria-label="Menú del panel">
      <img src={logo} alt="Moli-Cell" className="adm-rail-logo" />
      <div className="adm-menu" ref={createRef}>
        <button type="button" className="adm-rail-create" aria-haspopup="true" aria-expanded={menu === 'create'} onClick={() => toggle('create')}>
          <Plus size={22} strokeWidth={2.8} aria-hidden="true" />
          Crear
        </button>
        {menu === 'create' && (
          <div className="adm-pop side">
            <CreateItem to={NEW_SALE} icon={Receipt} label="Venta con productos" lime onClick={close} />
            <CreateItem to={FREE_SALE} icon={Banknote} label="Venta libre" hint="Solo el monto" lime onClick={close} />
            <hr className="adm-sep" />
            {CREATE.map((item) => <CreateItem key={item.to} {...item} hint={undefined} onClick={close} />)}
          </div>
        )}
      </div>
      <nav aria-label="Secciones">
        {SECTIONS.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `adm-rail-link ${isActive ? 'active' : ''}`}>
            <Icon size={21} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="adm-menu" ref={accountRef}>
        <button type="button" className="adm-rail-user" aria-haspopup="true" aria-expanded={menu === 'account'} aria-label={`Cuenta de ${name}`} onClick={() => toggle('account')}>
          {initial}
        </button>
        {menu === 'account' && (
          <div className="adm-pop side-up">
            <div style={{ padding: '10px 12px 8px' }}>
              <strong>{name}</strong>
              {user?.email && <p className="adm-small" style={{ overflowWrap: 'anywhere' }}>{user.email}</p>}
            </div>
            <hr className="adm-sep" />
            <a href="/" target="_blank" rel="noopener noreferrer" className="adm-item" onClick={close}><ExternalLink size={19} aria-hidden="true" /><span>Ver la tienda</span></a>
            <button type="button" className="adm-item danger" onClick={onLogout} disabled={isLoggingOut}><LogOut size={19} aria-hidden="true" /><span>{isLoggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</span></button>
          </div>
        )}
      </div>
    </aside>
  );
}

/** Barra de abajo del celular: lo de todos los días y el botón de crear. */
function BottomNav({ onCreate }) {
  const link = ({ to, label, icon: Icon, end }) => (
    <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
      <Icon size={22} aria-hidden="true" />
      <span>{label}</span>
    </NavLink>
  );
  return (
    <nav className="adm-nav" aria-label="Navegación rápida">
      {SECTIONS.slice(0, 2).map(link)}
      <button type="button" onClick={onCreate} aria-label="Crear" aria-haspopup="dialog"><Plus size={28} strokeWidth={2.8} aria-hidden="true" /></button>
      {SECTIONS.slice(2, 4).map(link)}
    </nav>
  );
}

// En las hojas los links usan `replace`: la hoja ya sumó una entrada al historial y así
// el botón Atrás vuelve a la página anterior con un solo toque.
function CreateSheet({ onClose, onGo }) {
  return (
    <Panel sheet overlay title="Crear" onClose={onClose}>
      <div className="adm-create-grid">
        <Link to={NEW_SALE} replace onClick={onGo}><Receipt size={26} aria-hidden="true" />Con productos</Link>
        <Link to={FREE_SALE} replace onClick={onGo}><Banknote size={26} aria-hidden="true" />Venta libre</Link>
      </div>
      <div>{CREATE.map((item) => <CreateItem key={item.to} {...item} replace onClick={onGo} />)}</div>
    </Panel>
  );
}

function SectionsSheet({ user, onClose, onGo, onLogout, isLoggingOut }) {
  return (
    <Panel sheet overlay title="Secciones" onClose={onClose}>
      <nav className="adm-sections" aria-label="Todas las secciones">
        {SECTIONS.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} replace onClick={onGo} className={({ isActive }) => (isActive ? 'active' : '')}>
            <Icon size={24} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <hr className="adm-hr" />
      <div>
        <p style={{ padding: '0 12px 6px' }}><strong>{user?.nombre || 'Administrador'}</strong><br /><span className="adm-small">{user?.email}</span></p>
        <a href="/" target="_blank" rel="noopener noreferrer" className="adm-item"><ExternalLink size={19} aria-hidden="true" /><span>Ver la tienda</span></a>
        <button type="button" className="adm-item danger" onClick={onLogout} disabled={isLoggingOut}><LogOut size={19} aria-hidden="true" /><span>{isLoggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</span></button>
      </div>
    </Panel>
  );
}

export default function AdminLayout() {
  const { adminUser, logout } = useAdminAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [sheet, setSheet] = useState(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const closeSheet = () => setSheet(null);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setLogoutError('');
    try {
      await logout();
      navigate('/admin/login');
    } catch {
      setSheet(null);
      setLogoutError('Probá de nuevo.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  // La nueva venta usa toda la pantalla, sin menú.
  const content = pathname === NEW_SALE ? <div className="adm"><Outlet /></div> : (
    <div className="adm adm-shell">
      <Rail user={adminUser} onLogout={handleLogout} isLoggingOut={isLoggingOut} />
      <main className="adm-main">
        <div className="adm-topbar">
          {/* El título de la página ya está en el encabezado: acá solo se ve en el celular. */}
          <p className="adm-topbar-title">{pathname === '/admin' ? greeting(adminUser) : titleOf(pathname)}</p>
          <IconButton icon={Menu} label="Todas las secciones" tone="white" onClick={() => setSheet('sections')} />
        </div>
        {logoutError && <ErrorBanner title="No se pudo cerrar la sesión" message={logoutError} />}
        <Outlet />
      </main>
      <BottomNav onCreate={() => setSheet('create')} />
      {sheet === 'create' && <CreateSheet onClose={closeSheet} onGo={closeSheet} />}
      {sheet === 'sections' && <SectionsSheet user={adminUser} onClose={closeSheet} onGo={closeSheet} onLogout={handleLogout} isLoggingOut={isLoggingOut} />}
    </div>
  );

  return (
    <ToastProvider>
      <ConfirmProvider>{content}</ConfirmProvider>
    </ToastProvider>
  );
}
