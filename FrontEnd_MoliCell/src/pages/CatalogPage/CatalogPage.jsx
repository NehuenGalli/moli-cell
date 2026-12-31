import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { 
  Search, 
  ChevronDown, 
  ChevronUp, 
  RotateCcw,
  SlidersHorizontal,
  X,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Tag,
  DollarSign,
  Percent
} from 'lucide-react';
import { productoService } from '../../services';
import ProductCard from '../../components/ProductCard/ProductCard';
import SelectMenu from '../../components/SelectMenu/SelectMenu';
import Seo from '../../components/Seo/Seo';
import { seoCatalogo } from '../../utils/seo';
import './CatalogPage.css';

const PAGE_SIZE = 20;
const MAX_PRICE = 1500000;
const SORT_OPTIONS = [
  { value: 'featured', label: 'Destacados' },
  { value: 'price-asc', label: 'Precio: menor a mayor' },
  { value: 'price-desc', label: 'Precio: mayor a menor' },
  { value: 'name-asc', label: 'Nombre: A - Z' },
];

export default function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchTerm = searchParams.get('buscar') || searchParams.get('q') || searchParams.get('search') || '';
  const selectedCategories = searchParams.getAll('categoria').length ? searchParams.getAll('categoria') : (searchParams.get('category') ? [searchParams.get('category')] : []);
  const selectedBrands = searchParams.getAll('marca').length ? searchParams.getAll('marca') : (searchParams.get('brand') ? [searchParams.get('brand')] : []);
  const onlyOffers = ['ofertas', 'oferta', 'descuento'].some((key) => searchParams.get(key) === 'true');
  const onlyFeatured = searchParams.get('destacados') === 'true';
  const appliedMaxPrice = searchParams.has('precioMax') ? Number(searchParams.get('precioMax')) : MAX_PRICE;
  const sortBy = searchParams.get('orden') || 'featured';
  const page = Math.max(1, Number.parseInt(searchParams.get('page'), 10) || 1);
  const [priceRange, setPriceRange] = useState({ min: 0, max: appliedMaxPrice });
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [openAccordions, setOpenAccordions] = useState({ categorias: false, marcas: false, precio: true, descuentos: true });
  const [retryVersion, setRetryVersion] = useState(0);
  const [result, setResult] = useState({
    key: null, productos: [], pagination: { totalItems: 0, totalPages: 1 },
    facetas: { categorias: [], marcas: [] }, error: null
  });

  const queryKey = JSON.stringify({
    q: searchTerm.trim(), categorias: selectedCategories, marcas: selectedBrands,
    conDescuento: onlyOffers, destacado: onlyFeatured,
    ...(appliedMaxPrice < MAX_PRICE ? { precioMax: appliedMaxPrice } : {}),
    orden: sortBy, page, limit: PAGE_SIZE
  });
  const loading = result.key !== queryKey;
  const error = loading ? null : result.error;
  const filteredProducts = loading ? [] : result.productos;
  const categoriesList = result.facetas.categorias;
  const brandsList = result.facetas.marcas;
  const totalItems = result.pagination.totalItems;
  const totalPages = result.pagination.totalPages;
  const firstItem = totalItems && filteredProducts.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastItem = firstItem ? firstItem + filteredProducts.length - 1 : 0;
  const pageNumbers = Array.from({ length: Math.min(5, totalPages) }, (_, index) => Math.max(1, Math.min(page - 2, totalPages - 4)) + index);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const response = await productoService.obtenerCatalogo(JSON.parse(queryKey));
        if (active) setResult({ ...response, key: queryKey, error: null });
      } catch {
        if (active) setResult({
          key: queryKey, productos: [], pagination: { totalItems: 0, totalPages: 1 },
          facetas: { categorias: [], marcas: [] }, error: 'No pudimos cargar el catálogo. Intentá nuevamente.'
        });
      }
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [queryKey, retryVersion]);

  const updateFilters = (changes, { resetPage = true, replace = false } = {}) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      Object.entries(changes).forEach(([key, value]) => {
        next.delete(key);
        if (Array.isArray(value)) value.forEach((item) => next.append(key, item));
        else if (value !== null && value !== false && value !== '') next.set(key, String(value));
      });
      if (resetPage) next.delete('page');
      return next;
    }, { replace });
  };
  const setSearchTerm = (value) => updateFilters({ buscar: value, q: null, search: null }, { replace: true });
  const setOnlyOffers = (value) => updateFilters({ ofertas: value, oferta: null, descuento: null });
  const setOnlyFeatured = (value) => updateFilters({ destacados: value });
  const setSortBy = (value) => updateFilters({ orden: value });
  const setAppliedMaxPrice = (value) => updateFilters({ precioMax: value < MAX_PRICE ? value : null });
  const toggleAccordion = (section) => setOpenAccordions((previous) => ({ ...previous, [section]: !previous[section] }));
  const handleCategoryToggle = (name) => updateFilters({ categoria: selectedCategories.includes(name) ? selectedCategories.filter((value) => value !== name) : [...selectedCategories, name], category: null });
  const handleBrandToggle = (name) => updateFilters({ marca: selectedBrands.includes(name) ? selectedBrands.filter((value) => value !== name) : [...selectedBrands, name], brand: null });
  const handleResetFilters = () => {
    setPriceRange({ min: 0, max: MAX_PRICE });
    setSearchParams({});
  };
  const goToPage = (nextPage) => {
    updateFilters({ page: nextPage }, { resetPage: false });
    document.getElementById('catalog-products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const retry = () => {
    setResult((previous) => ({ ...previous, key: null }));
    setRetryVersion((version) => version + 1);
  };
  const activeFiltersCount = selectedCategories.length + selectedBrands.length + (onlyOffers ? 1 : 0) + (onlyFeatured ? 1 : 0) + (appliedMaxPrice < MAX_PRICE ? 1 : 0) + (searchTerm.trim() ? 1 : 0);

  const seo = seoCatalogo({
    categorias: selectedCategories,
    pagina: page,
    otrosFiltros: activeFiltersCount > selectedCategories.length || sortBy !== 'featured',
  });

  return (
    <div className="catalog-page">
      <Seo {...seo} />
      <div className="catalog-page-container">
        
        {/* Breadcrumb */}
        <nav className="catalog-breadcrumb">
          <Link to="/">Inicio</Link>
          <span className="sep">&gt;</span>
          <span className="active">Catálogo</span>
        </nav>

        {/* Encabezado del Catálogo */}
        <header className="catalog-header">
          <h1 className="catalog-title">{onlyFeatured ? 'Productos destacados' : (onlyOffers ? 'Todas las ofertas' : (selectedCategories.length === 1 ? selectedCategories[0] : 'Catálogo completo'))}</h1>
          <p className="catalog-subtitle">
            Encontrá smartphones, audio, cargadores, fundas y repuestos con garantía oficial Moli-Cell.
          </p>
        </header>

        {/* ── BARRA UNIFICADA DE BÚSQUEDA Y ORDENAMIENTO (Idéntica a las fotos) ── */}
        <div className="catalog-top-bar">
          
          <div className="top-search-field">
            <Search size={18} className="search-icon" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nombre, marca o modelo..."
              className="top-search-input"
            />
            {searchTerm && (
              <button 
                type="button" 
                onClick={() => setSearchTerm('')} 
                className="search-clear-btn"
                aria-label="Borrar búsqueda"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="top-controls-right">
            {/* Botón de Filtros para Móviles */}
            <button
              type="button"
              className="btn-mobile-filter-trigger"
              onClick={() => setIsMobileFilterOpen(true)}
            >
              <SlidersHorizontal size={16} />
              <span>Filtros</span>
              {activeFiltersCount > 0 && (
                <span className="mobile-filter-badge">{activeFiltersCount}</span>
              )}
            </button>

            {/* Ordenar por */}
            <div className="top-sort-wrap">
              <span className="sort-label">Ordenar por:</span>
              <SelectMenu label="Ordenar por" value={sortBy} options={SORT_OPTIONS} onChange={setSortBy} />
            </div>
          </div>

        </div>

        {/* ── GRID PRINCIPAL: SIDEBAR DE ACORDEONES + GRILLA DE PRODUCTOS ── */}
        <div className="catalog-content-layout">
          
          {/* ── SIDEBAR CON ACORDEONES (Foto 1 y Foto 2) ── */}
          <aside className="catalog-sidebar">
            <div className="sidebar-accordions-box">
              
              {/* 1. Categorías */}
              <div className="accordion-item">
                <button
                  type="button"
                  className="accordion-header"
                  onClick={() => toggleAccordion('categorias')}
                >
                  <div className="accordion-title-wrap">
                    <LayoutGrid size={18} className="accordion-icon" />
                    <span>Categorías {selectedCategories.length > 0 ? `(${selectedCategories.length})` : ''}</span>
                  </div>
                  {openAccordions.categorias ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>

                {openAccordions.categorias && (
                  <div className="accordion-body animate-slide-down">
                    {categoriesList.map(cat => (
                      <label key={cat.name} className="sidebar-checkbox-label">
                        <input
                          type="checkbox"
                          checked={selectedCategories.includes(cat.name)}
                          onChange={() => handleCategoryToggle(cat.name)}
                        />
                        <span className="custom-box"></span>
                        <span className="checkbox-text">{cat.name} ({cat.count})</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. Marcas */}
              <div className="accordion-item">
                <button
                  type="button"
                  className="accordion-header"
                  onClick={() => toggleAccordion('marcas')}
                >
                  <div className="accordion-title-wrap">
                    <Tag size={18} className="accordion-icon" />
                    <span>Marcas {selectedBrands.length > 0 ? `(${selectedBrands.length})` : ''}</span>
                  </div>
                  {openAccordions.marcas ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>

                {openAccordions.marcas && (
                  <div className="accordion-body animate-slide-down">
                    {brandsList.map(brand => (
                      <label key={brand.name} className="sidebar-checkbox-label">
                        <input
                          type="checkbox"
                          checked={selectedBrands.includes(brand.name)}
                          onChange={() => handleBrandToggle(brand.name)}
                        />
                        <span className="custom-box"></span>
                        <span className="checkbox-text">{brand.name} ({brand.count})</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Precio */}
              <div className="accordion-item">
                <button
                  type="button"
                  className="accordion-header"
                  onClick={() => toggleAccordion('precio')}
                >
                  <div className="accordion-title-wrap">
                    <DollarSign size={18} className="accordion-icon" />
                    <span>Precio</span>
                  </div>
                  {openAccordions.precio ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>

                {openAccordions.precio && (
                  <div className="accordion-body animate-slide-down">
                    <div className="price-filter-content">
                      <input
                        type="range"
                        min="5000"
                        max="1500000"
                        step="5000"
                        value={priceRange.max}
                        onChange={(e) => setPriceRange(prev => ({ ...prev, max: Number(e.target.value) }))}
                        className="sidebar-price-slider"
                      />
                      <div className="price-slider-labels">
                        <span>$0</span>
                        <span>${priceRange.max.toLocaleString('es-AR')}</span>
                      </div>
                      <button 
                        type="button" 
                        onClick={() => setAppliedMaxPrice(priceRange.max)}
                        className="btn-apply-price-filter"
                      >
                        Aplicar filtro
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Descuentos */}
              <div className="accordion-item">
                <button
                  type="button"
                  className="accordion-header"
                  onClick={() => toggleAccordion('descuentos')}
                >
                  <div className="accordion-title-wrap">
                    <Percent size={18} className="accordion-icon" />
                    <span>Descuentos</span>
                  </div>
                  {openAccordions.descuentos ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>

                {openAccordions.descuentos && (
                  <div className="accordion-body animate-slide-down">
                    <label className="sidebar-checkbox-label">
                      <input
                        type="checkbox"
                        checked={onlyOffers}
                        onChange={(e) => setOnlyOffers(e.target.checked)}
                      />
                      <span className="custom-box"></span>
                      <span className="checkbox-text">Solo productos en oferta</span>
                    </label>
                    <label className="sidebar-checkbox-label">
                      <input type="checkbox" checked={onlyFeatured} onChange={(e) => setOnlyFeatured(e.target.checked)} />
                      <span className="custom-box"></span>
                      <span className="checkbox-text">Solo productos destacados</span>
                    </label>
                  </div>
                )}
              </div>

            </div>

            {/* Botón de Limpiar Filtros abajo */}
            <button
              type="button"
              onClick={handleResetFilters}
              className="btn-sidebar-reset-accordions"
            >
              <RotateCcw size={15} />
              <span>Limpiar filtros</span>
            </button>

          </aside>

          {/* ── ÁREA PRINCIPAL DE PRODUCTOS ── */}
          <main id="catalog-products" className="catalog-products-main" aria-busy={loading}>
            
            <div className="products-results-count">
              <span>{loading ? 'Buscando productos…' : <>Mostrando <strong>{firstItem}–{lastItem}</strong> de {totalItems} productos</>}</span>
            </div>

            {loading ? (
              <p role="status" className="catalog-loading">Cargando productos…</p>
            ) : error ? (
              <div className="catalog-empty-results" role="alert">
                <p>{error}</p>
                <button type="button" className="btn-reset-results" onClick={retry}>Reintentar</button>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="catalog-empty-results">
                <Search size={40} className="empty-search-icon" />
                <h3>No encontramos productos</h3>
                <p>Proba ajustando los filtros o realizando otra búsqueda.</p>
                <button type="button" onClick={handleResetFilters} className="btn-reset-results">
                  <RotateCcw size={16} />
                  <span>Limpiar filtros</span>
                </button>
              </div>
            ) : (
              <div className="catalog-cards-grid">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id_producto || product.id}
                    product={product}
                  />
                ))}
              </div>
            )}

            {!loading && !error && filteredProducts.length > 0 && (
              <nav className="catalog-pagination" aria-label="Páginas del catálogo">
                <button type="button" className="pagination-btn nav-arrow" aria-label="Página anterior" disabled={page <= 1} onClick={() => goToPage(page - 1)}>
                  <ChevronLeft size={16} />
                </button>
                {pageNumbers.map((number) => (
                  <button key={number} type="button" className={'pagination-btn ' + (page === number ? 'active' : '')} aria-label={'Página ' + number} aria-current={page === number ? 'page' : undefined} onClick={() => goToPage(number)}>
                    {number}
                  </button>
                ))}
                <button type="button" className="pagination-btn nav-arrow" aria-label="Página siguiente" disabled={page >= totalPages} onClick={() => goToPage(page + 1)}>
                  <ChevronRight size={16} />
                </button>
                <span className="pagination-summary">Página {page} de {totalPages}</span>
              </nav>
            )}

          </main>

        </div>

      </div>

      {/* ── DRAWER DE FILTROS EN MOBILE ── */}
      {isMobileFilterOpen && (
        <div className="mobile-filter-overlay" onClick={() => setIsMobileFilterOpen(false)}>
          <div className="mobile-filter-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <h3>Filtros</h3>
              <button type="button" onClick={() => setIsMobileFilterOpen(false)} className="drawer-close-btn" aria-label="Cerrar filtros">
                <X size={20} />
              </button>
            </div>

            <div className="drawer-body">
              {/* 1. Categorías */}
              <div className="accordion-item">
                <button
                  type="button"
                  className="accordion-header"
                  onClick={() => toggleAccordion('categorias')}
                >
                  <div className="accordion-title-wrap">
                    <LayoutGrid size={18} className="accordion-icon" />
                    <span>Categorías {selectedCategories.length > 0 ? `(${selectedCategories.length})` : ''}</span>
                  </div>
                  {openAccordions.categorias ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>

                {openAccordions.categorias && (
                  <div className="accordion-body animate-slide-down">
                    {categoriesList.map(cat => (
                      <label key={cat.name} className="sidebar-checkbox-label">
                        <input
                          type="checkbox"
                          checked={selectedCategories.includes(cat.name)}
                          onChange={() => handleCategoryToggle(cat.name)}
                        />
                        <span className="custom-box"></span>
                        <span className="checkbox-text">{cat.name} ({cat.count})</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. Marcas */}
              <div className="accordion-item">
                <button
                  type="button"
                  className="accordion-header"
                  onClick={() => toggleAccordion('marcas')}
                >
                  <div className="accordion-title-wrap">
                    <Tag size={18} className="accordion-icon" />
                    <span>Marcas {selectedBrands.length > 0 ? `(${selectedBrands.length})` : ''}</span>
                  </div>
                  {openAccordions.marcas ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>

                {openAccordions.marcas && (
                  <div className="accordion-body animate-slide-down">
                    {brandsList.map(brand => (
                      <label key={brand.name} className="sidebar-checkbox-label">
                        <input
                          type="checkbox"
                          checked={selectedBrands.includes(brand.name)}
                          onChange={() => handleBrandToggle(brand.name)}
                        />
                        <span className="custom-box"></span>
                        <span className="checkbox-text">{brand.name} ({brand.count})</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Precio */}
              <div className="accordion-item">
                <button
                  type="button"
                  className="accordion-header"
                  onClick={() => toggleAccordion('precio')}
                >
                  <div className="accordion-title-wrap">
                    <DollarSign size={18} className="accordion-icon" />
                    <span>Precio</span>
                  </div>
                  {openAccordions.precio ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>

                {openAccordions.precio && (
                  <div className="accordion-body animate-slide-down">
                    <div className="price-filter-content">
                      <input
                        type="range"
                        min="5000"
                        max="1500000"
                        step="5000"
                        value={priceRange.max}
                        onChange={(e) => setPriceRange(prev => ({ ...prev, max: Number(e.target.value) }))}
                        className="sidebar-price-slider"
                      />
                      <div className="price-slider-labels">
                        <span>$0</span>
                        <span>${priceRange.max.toLocaleString('es-AR')}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Descuentos */}
              <div className="accordion-item">
                <button
                  type="button"
                  className="accordion-header"
                  onClick={() => toggleAccordion('descuentos')}
                >
                  <div className="accordion-title-wrap">
                    <Percent size={18} className="accordion-icon" />
                    <span>Descuentos</span>
                  </div>
                  {openAccordions.descuentos ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>

                {openAccordions.descuentos && (
                  <div className="accordion-body animate-slide-down">
                    <label className="sidebar-checkbox-label">
                      <input
                        type="checkbox"
                        checked={onlyOffers}
                        onChange={(e) => setOnlyOffers(e.target.checked)}
                      />
                      <span className="custom-box"></span>
                      <span className="checkbox-text">Solo productos en oferta</span>
                    </label>
                    <label className="sidebar-checkbox-label">
                      <input type="checkbox" checked={onlyFeatured} onChange={(e) => setOnlyFeatured(e.target.checked)} />
                      <span className="custom-box"></span>
                      <span className="checkbox-text">Solo productos destacados</span>
                    </label>
                  </div>
                )}
              </div>
            </div>

            <div className="drawer-footer">
              <button type="button" onClick={handleResetFilters} className="drawer-btn-reset">
                Limpiar
              </button>
              <button 
                type="button" 
                onClick={() => {
                  setAppliedMaxPrice(priceRange.max);
                  setIsMobileFilterOpen(false);
                }} 
                className="drawer-btn-apply"
              >
                Ver ({totalItems}) resultados
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
