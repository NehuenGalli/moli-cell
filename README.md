# Moli-Cell

Tienda online y sistema de gestión para un local de celulares y accesorios de Quilmes, Buenos Aires. Reúne en un solo lugar la venta, el stock, las reparaciones y las ganancias del negocio.

**Tienda en producción: [molicell.com.ar](https://molicell.com.ar)**

![Inicio de la tienda](docs/tienda.jpg)

## Qué hace

**La tienda (clientes)**
- Catálogo con búsqueda, filtros por categoría, marca y precio, y ofertas.
- Carrito que arma el pedido y lo envía por WhatsApp, donde se acuerdan el pago y la entrega.
- Seguimiento de reparaciones con un código, sin mostrar datos personales.

**El panel (dueño del local)**
- Ventas con descuento de stock, formas de pago y ticket impreso.
- Órdenes de servicio técnico, con aviso al cliente por WhatsApp.
- Pedidos, gastos, deudas con pagos parciales y reporte de ganancias.
- Productos con varias fotos y opción de quitarles el fondo.

## El panel por dentro

Es privado, así que estas son capturas. Las ventas, los clientes y los importes son inventados.

| Inicio | Nueva venta |
|---|---|
| ![Resumen del día](docs/panel-inicio.jpg) | ![Carga de una venta](docs/panel-venta.jpg) |
| **Servicio técnico** | **Ganancias** |
| ![Órdenes de reparación](docs/panel-reparaciones.jpg) | ![Reporte de ganancias del mes](docs/panel-ganancias.jpg) |

## Tecnologías

| Parte | Con qué está hecha |
|---|---|
| Frontend | React 19, React Router, Vite, CSS propio |
| Backend | Node.js 22, Express 5, Joi, JWT |
| Base de datos | PostgreSQL, con SQL parametrizado y sin ORM |
| Imágenes | Cloudinary |
| Impresión | Agente propio en Node.js para impresoras térmicas (ESC/POS) |
| Pruebas | Jest y Supertest en el backend, Vitest y Testing Library en el frontend |
| Publicación | Cloudflare Pages (web), Render (API), Supabase (base) |

## Cómo está armado

```text
FrontEnd_MoliCell/    Tienda y panel (React)
  functions/          Funciones de Cloudflare: sitemap y vista previa de productos
BackEnd_MoliCell/     API REST
ThermalPrintAgent/    Programa que imprime los tickets en la PC del local
```

En el backend, cada solicitud recorre `routes → controllers → services → repositories`. Los services tienen las reglas del negocio y reciben sus dependencias por inyección, así que se prueban sin base de datos. Hay un test que falla si una capa importa algo que no le corresponde.

## Decisiones que vale la pena mirar

- **El stock no se vende dos veces.** Cada venta corre en una transacción que bloquea los productos antes de validar el stock. Hay pruebas con solicitudes simultáneas. → [`venta.service.js`](BackEnd_MoliCell/src/services/venta.service.js), [`unitOfWork.js`](BackEnd_MoliCell/src/repositories/unitOfWork.js)
- **Los importes los calcula el servidor.** El navegador manda productos y cantidades; el precio, el descuento y el total salen del backend. Cada venta guarda el precio y el costo del momento, para que las ganancias pasadas no cambien si después sube un precio. → [`importes.js`](BackEnd_MoliCell/src/domain/importes.js)
- **Sesión en cookie `HttpOnly`, con protección CSRF.** También hay límite de intentos, cabeceras de seguridad y validación de todo lo que entra. → [`authMiddleware.js`](BackEnd_MoliCell/src/middlewares/authMiddleware.js), [`index.js`](BackEnd_MoliCell/index.js)
- **Los productos se ven bien al compartirlos.** WhatsApp no ejecuta JavaScript, así que una función completa el título, la foto y la descripción antes de enviar la página. Si la API no responde a tiempo, la página se abre igual. → [`functions/producto/[id].js`](FrontEnd_MoliCell/functions/producto/%5Bid%5D.js)
- **Imprimir sin diálogos.** El navegador no puede hablar directo con una impresora térmica. Un programa chico en la PC del local recibe el ticket y lo imprime. → [`agent.js`](ThermalPrintAgent/agent.js)

## Probarlo en tu compu

Hace falta Node.js 22 y PostgreSQL.

```sh
# API, en http://localhost:3000
cd BackEnd_MoliCell
npm ci
cp .env.example .env     # completar DATABASE_URL, JWT_SECRET y el admin
npm run init-db          # crea las tablas en una base vacía
npm run seed-admin       # crea el usuario del panel
npm run dev
```

```sh
# Web, en http://localhost:5173 (panel en /admin/login)
cd FrontEnd_MoliCell
npm ci
npm run dev
```

Las credenciales de Cloudinary solo hacen falta para subir fotos.

**Pruebas:** `npm test` en cada carpeta. Las de integración del backend necesitan una segunda base cuyo nombre contenga `test`, en `DATABASE_URL_TEST`.

## Sobre el proyecto

Desarrollado por **Nehuen Gallitelli** para un cliente real.

[LinkedIn](https://www.linkedin.com/in/nehuen-gallitelli-993117246) · [Portafolio](https://portafolio-nehuen-gallitelli.vercel.app) · [GitHub](https://github.com/NehuenGalli)

El código se publica como muestra de trabajo. La marca, el logo y las imágenes pertenecen a Moli-Cell.
