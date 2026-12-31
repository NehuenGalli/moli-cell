import { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { Link, Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/navbar/Navbar';
import Hero from './components/hero/Hero';
import CategoryGrid from './components/CategoryGrid/CategoryGrid';
import Offers from './components/Offers/Offers';
import FeaturedProducts from './components/FeaturedProducts/FeaturedProducts';
import PhoneCases from './components/PhoneCases/PhoneCases';
import SpareParts from './components/SpareParts/SpareParts';
import ServiceBanner from './components/ServiceBanner/ServiceBanner';
import StoreBenefits from './components/StoreBenefits/StoreBenefits';
import BrandsBar from './components/BrandsBar/BrandsBar';
import CatalogPreview from './components/CatalogPreview/CatalogPreview';
import CartDrawer from './components/CartDrawer/CartDrawer';
import Footer from './components/Footer/Footer';
import FloatingWhatsApp from './components/FloatingWhatsApp/FloatingWhatsApp';
import Seo from './components/Seo/Seo';
import ScrollToTop from './components/ScrollToTop/ScrollToTop';
import { categoriaService, productoService } from './services';
import { AddToCartContext } from './context/cartContext';
import { PAGINAS } from './utils/seo';
import { actualizarCarrito, aplicarCambios, guardarCarrito, leerCarrito, limitarAlStock } from './utils/carrito';

// Importaciones del Panel de Administración
import { AdminAuthProvider } from './admin/context/AdminAuthContext';
import AdminProtectedRoute from './admin/components/AdminProtectedRoute';

const ContactPage = lazy(() => import('./pages/ContactPage/ContactPage'));
const ProductPage = lazy(() => import('./pages/ProductPage/ProductPage'));
const TechnicalServicePage = lazy(() => import('./pages/TechnicalServicePage/TechnicalServicePage'));
const CatalogPage = lazy(() => import('./pages/CatalogPage/CatalogPage'));
const AdminLayout = lazy(() => import('./admin/components/AdminLayout'));
const AdminLoginPage = lazy(() => import('./admin/pages/AdminLoginPage'));
const AdminDashboardPage = lazy(() => import('./admin/pages/AdminDashboardPage'));
const AdminProductsPage = lazy(() => import('./admin/pages/AdminProductsPage'));
const AdminCategoriesBrandsPage = lazy(() => import('./admin/pages/AdminCategoriesBrandsPage'));
const AdminRepairsPage = lazy(() => import('./admin/pages/AdminRepairsPage'));
const AdminSalesPage = lazy(() => import('./admin/pages/AdminSalesPage'));
const NewSalePage = lazy(() => import('./admin/pages/NewSalePage'));
const AdminExpensesPage = lazy(() => import('./admin/pages/AdminExpensesPage'));
const AdminDebtorsPage = lazy(() => import('./admin/pages/AdminDebtorsPage'));
const AdminProfitsPage = lazy(() => import('./admin/pages/AdminProfitsPage'));
const AdminOrdersPage = lazy(() => import('./admin/pages/AdminOrdersPage'));

import './App.css';

function RouteLoadingFallback({ admin = false }) {
  return (
    <div
      className={admin ? 'admin-route-fallback' : 'route-fallback'}
      role="status"
      aria-live="polite"
    >
      <span className="route-loading-spinner" aria-hidden="true" />
      Cargando…
    </div>
  );
}

function AdminPageBoundary({ children }) {
  return (
    <Suspense fallback={<RouteLoadingFallback admin />}>
      {children}
    </Suspense>
  );
}

// ─── Componente para la Tienda Pública ────────────────────────────────────
function PublicStoreLayout({ totalCartCount, categorias, isCartOpen, setIsCartOpen, cartItems, handleUpdateQuantity, handleRemoveItem, children }) {
  return (
    <div className="app-container">
      <Navbar
        cartCount={totalCartCount}
        categorias={categorias}
        onOpenCart={() => setIsCartOpen(true)}
      />

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartItems={cartItems}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
      />

      {children}

      <Footer categorias={categorias} />
      <FloatingWhatsApp />
    </div>
  );
}

// ─── Página principal (Home) ───────────────────────────────────────────────
function HomePage({ categorias, ofertas, destacados, loading, error }) {
  const [catalogo, setCatalogo] = useState(null);

  // Productos, total y marcas con stock. Si falla, el inicio funciona igual sin esos datos.
  useEffect(() => {
    let active = true;
    const cargarResumen = async () => {
      try {
        const data = await productoService.obtenerCatalogo({ page: 1, orden: 'name-asc' });
        if (active && data) setCatalogo(data);
      } catch (err) {
        console.error('Error al cargar el resumen del catálogo:', err);
      }
    };
    cargarResumen();
    return () => { active = false; };
  }, []);

  return (
    <main>
      <Seo {...PAGINAS.inicio} />
      <Hero />
      <StoreBenefits />
      <CategoryGrid categorias={categorias} />
      {error && <p className="store-load-error" role="alert">No pudimos cargar los productos. Podés volver a intentar desde el catálogo.</p>}
      <Offers productos={ofertas} />
      <FeaturedProducts productos={destacados} />
      <PhoneCases categorias={categorias} />
      <ServiceBanner />
      <SpareParts categorias={categorias} loading={loading} />
      <BrandsBar marcas={catalogo?.facetas?.marcas} />
      <CatalogPreview
        productos={loading ? [] : catalogo?.productos}
        total={catalogo?.pagination?.totalItems}
        yaMostrados={[...ofertas, ...destacados]}
      />
    </main>
  );
}

// ─── Página no encontrada ──────────────────────────────────────────────────
function NotFoundPage() {
  return (
    <main className="not-found-page">
      <meta name="robots" content="noindex" />
      <h1>No encontramos esta página</h1>
      <p>Puede que el enlace esté mal escrito o que la página ya no exista.</p>
      <Link to="/catalogo">Ver el catálogo</Link>
    </main>
  );
}

// ─── App principal ─────────────────────────────────────────────────────────
function App() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const needsHomeData = location.pathname === '/';
  const categoriesLoaded = useRef(false);
  const homeLoaded = useRef(false);
  const [categorias, setCategorias] = useState([]);
  const [productos, setProductos] = useState([]);
  const [ofertas, setOfertas] = useState([]);
  const [destacados, setDestacados] = useState([]);
  const [homeError, setHomeError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const [cartItems, setCartItems] = useState(leerCarrito);
  const cartRefreshed = useRef(false);

  useEffect(() => { guardarCarrito(cartItems); }, [cartItems]);

  // Un carrito de otra visita puede tener precios o stock viejos.
  useEffect(() => {
    if (isAdminRoute || cartRefreshed.current) return;
    cartRefreshed.current = true;
    const guardados = leerCarrito();
    if (guardados.length === 0) return;
    actualizarCarrito(guardados, productoService.obtenerProductoPorId)
      .then((cambios) => setCartItems((items) => aplicarCambios(items, cambios)));
  }, [isAdminRoute]);

  const totalCartCount = cartItems.reduce((acc, item) => acc + item.cantidad, 0);

  const handleAddToCart = (product) => {
    setCartItems(prevItems => {
      const existing = prevItems.find(item => String(item.id) === String(product.id));
      if (existing) {
        return prevItems.map(item =>
          String(item.id) === String(product.id)
            ? { ...item, precio: product.precio, stock: product.stock, cantidad: limitarAlStock(item.cantidad + (product.cantidad || 1), product.stock) }
            : item
        );
      }
      return [...prevItems, { 
        id: product.id,
        nombre: product.nombre || product.name,
        precio: product.precio,
        imagen: product.imagen || product.img_url,
        stock: product.stock,
        cantidad: limitarAlStock(product.cantidad || 1, product.stock)
      }];
    });
  };

  const handleUpdateQuantity = (id, newQuantity) => {
    if (newQuantity <= 0) return;
    setCartItems(prevItems =>
      prevItems.map(item =>
        String(item.id) === String(id) ? { ...item, cantidad: limitarAlStock(newQuantity, item.stock) } : item
      )
    );
  };

  const handleRemoveItem = (id) => {
    setCartItems(prevItems => prevItems.filter(item => String(item.id) !== String(id)));
  };

  useEffect(() => {
    if (isAdminRoute) return;
    if (categoriesLoaded.current && (!needsHomeData || homeLoaded.current)) return;
    let active = true;
    if (needsHomeData && !homeLoaded.current) setLoading(true);
    const fetchData = async () => {
      try {
        const [cats, offers, featured] = await Promise.all([
          categoriesLoaded.current ? Promise.resolve(null) : categoriaService.obtenerCategorias(),
          needsHomeData && !homeLoaded.current ? productoService.obtenerProductos({ conDescuento: true, limit: 10 }) : Promise.resolve(null),
          needsHomeData && !homeLoaded.current ? productoService.obtenerProductos({ destacado: true, limit: 10 }) : Promise.resolve(null)
        ]);
        if (!active) return;
        if (Array.isArray(cats)) {
          setCategorias(cats);
          categoriesLoaded.current = true;
        }
        if (Array.isArray(offers) && Array.isArray(featured)) {
          setOfertas(offers);
          setDestacados(featured);
          setProductos([...new Map([...offers, ...featured].map((p) => [p.id, p])).values()]);
          setHomeError(false);
          homeLoaded.current = true;
        }
      } catch (error) {
        console.error('Error al conectar con el backend:', error);
        if (active) setHomeError(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchData();
    return () => { active = false; };
  }, [isAdminRoute, needsHomeData]);

  return (
    <AdminAuthProvider>
      {/* React 19 lo ubica en <head>: evita que los buscadores indexen el panel */}
      {isAdminRoute && <meta name="robots" content="noindex, nofollow" />}
      <ScrollToTop />
      <AddToCartContext value={handleAddToCart}>
      <Suspense fallback={<RouteLoadingFallback admin={isAdminRoute} />}>
        <Routes>
        {/* ── RUTAS PÚBLICAS DE LA TIENDA ── */}
        <Route
          path="/"
          element={
            <PublicStoreLayout
              totalCartCount={totalCartCount}
              categorias={categorias}
              isCartOpen={isCartOpen}
              setIsCartOpen={setIsCartOpen}
              cartItems={cartItems}
              handleUpdateQuantity={handleUpdateQuantity}
              handleRemoveItem={handleRemoveItem}
            >
              <HomePage
                categorias={categorias}
                ofertas={ofertas}
                destacados={destacados}
                error={homeError}
                loading={loading}
              />
            </PublicStoreLayout>
          }
        />
        <Route
          path="/catalogo"
          element={
            <PublicStoreLayout
              totalCartCount={totalCartCount}
              categorias={categorias}
              isCartOpen={isCartOpen}
              setIsCartOpen={setIsCartOpen}
              cartItems={cartItems}
              handleUpdateQuantity={handleUpdateQuantity}
              handleRemoveItem={handleRemoveItem}
            >
              <CatalogPage />
            </PublicStoreLayout>
          }
        />
        <Route
          path="/contacto"
          element={
            <PublicStoreLayout
              totalCartCount={totalCartCount}
              categorias={categorias}
              isCartOpen={isCartOpen}
              setIsCartOpen={setIsCartOpen}
              cartItems={cartItems}
              handleUpdateQuantity={handleUpdateQuantity}
              handleRemoveItem={handleRemoveItem}
            >
              <ContactPage />
            </PublicStoreLayout>
          }
        />
        <Route
          path="/servicio-tecnico"
          element={
            <PublicStoreLayout
              totalCartCount={totalCartCount}
              categorias={categorias}
              isCartOpen={isCartOpen}
              setIsCartOpen={setIsCartOpen}
              cartItems={cartItems}
              handleUpdateQuantity={handleUpdateQuantity}
              handleRemoveItem={handleRemoveItem}
            >
              <TechnicalServicePage />
            </PublicStoreLayout>
          }
        />
        <Route
          path="/producto/:id"
          element={
            <PublicStoreLayout
              totalCartCount={totalCartCount}
              categorias={categorias}
              isCartOpen={isCartOpen}
              setIsCartOpen={setIsCartOpen}
              cartItems={cartItems}
              handleUpdateQuantity={handleUpdateQuantity}
              handleRemoveItem={handleRemoveItem}
            >
              <ProductPage
                productos={productos}
                onAddToCart={handleAddToCart}
              />
            </PublicStoreLayout>
          }
        />

        <Route
          path="*"
          element={
            <PublicStoreLayout
              totalCartCount={totalCartCount}
              categorias={categorias}
              isCartOpen={isCartOpen}
              setIsCartOpen={setIsCartOpen}
              cartItems={cartItems}
              handleUpdateQuantity={handleUpdateQuantity}
              handleRemoveItem={handleRemoveItem}
            >
              <NotFoundPage />
            </PublicStoreLayout>
          }
        />

        {/* ── RUTAS DEL PANEL DE ADMINISTRACIÓN ── */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        
        <Route
          path="/admin"
          element={
            <AdminProtectedRoute>
              <AdminLayout />
            </AdminProtectedRoute>
          }
        >
          <Route index element={<AdminPageBoundary><AdminDashboardPage /></AdminPageBoundary>} />
          <Route path="productos" element={<AdminPageBoundary><AdminProductsPage /></AdminPageBoundary>} />
          <Route path="categorias-marcas" element={<AdminPageBoundary><AdminCategoriesBrandsPage /></AdminPageBoundary>} />
          <Route path="reparaciones" element={<AdminPageBoundary><AdminRepairsPage /></AdminPageBoundary>} />
          <Route path="ventas" element={<AdminPageBoundary><AdminSalesPage /></AdminPageBoundary>} />
          <Route path="ventas/nueva" element={<AdminPageBoundary><NewSalePage /></AdminPageBoundary>} />
          <Route path="gastos" element={<AdminPageBoundary><AdminExpensesPage /></AdminPageBoundary>} />
          <Route path="deudores" element={<AdminPageBoundary><AdminDebtorsPage /></AdminPageBoundary>} />
          <Route path="ganancias" element={<AdminPageBoundary><AdminProfitsPage /></AdminPageBoundary>} />
          <Route path="pedidos" element={<AdminPageBoundary><AdminOrdersPage /></AdminPageBoundary>} />
        </Route>
        </Routes>
      </Suspense>
      </AddToCartContext>
    </AdminAuthProvider>
  );
}

export default App;
