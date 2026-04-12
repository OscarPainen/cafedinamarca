# ☕ Café Dinamarca — Sistema de Gestión

Aplicación web para la gestión integral de una cafetería. Incluye Punto de Venta (POS), control de inventario, gestión de personal y dashboard con estadísticas en tiempo real.

Desarrollado como proyecto personal para explorar arquitecturas frontend modernas con React 19 y TanStack Query.

---

## ¿Qué hace este proyecto?

- 🛒 **POS (Punto de Venta):** selección de productos por categoría, carrito y procesamiento de ventas
- 📊 **Dashboard:** KPIs en tiempo real (ventas diarias, productos más vendidos, alertas de stock bajo)
- 📦 **Inventario:** CRUD de ingredientes con control de stock mínimo y proveedores
- 👥 **Personal:** gestión de empleados y roles
- 🧾 **Historial de ventas:** registro y consulta de transacciones

---

## Stack tecnológico

| Área | Tecnología |
|---|---|
| **Framework** | React 19 + Vite |
| **Lenguaje** | JavaScript ES6+ |
| **Estilos** | Tailwind CSS + variables CSS personalizadas |
| **Componentes UI** | Radix UI (headless) + Lucide React |
| **Estado y datos** | TanStack React Query |
| **Gráficos** | Recharts |
| **Enrutamiento** | React Router v6 |

---

## 📁 Estructura del proyecto

```
src/
├── api/
│   └── base44Client.js      # API simulada con localStorage
├── components/
│   ├── ui/                  # Componentes base (Botones, Inputs, Cards)
│   ├── dashboard/           # Componentes del Dashboard
│   └── pos/                 # Componentes del Punto de Venta
├── pages/
│   ├── Dashboard.jsx        # Tablero de control y KPIs
│   ├── POS.jsx              # Punto de Venta
│   ├── Inventory.jsx        # Gestión de stock e ingredientes
│   ├── Products.jsx         # CRUD de productos
│   ├── Sales.jsx            # Historial de ventas
│   └── Staff.jsx            # Gestión de personal
├── entities/                # Definiciones de esquema y tipos
├── Layout.jsx               # Layout principal (Sidebar + contenido)
└── utils.js                 # Utilidades globales
```

---

## 🚀 Instalación y ejecución

### Requisitos previos
- Node.js 18+
- npm

### Pasos

1. **Clonar el repositorio**
```bash
git clone https://github.com/OscarPainen/nombre-del-repo.git
cd cafe-dinamarca
```

2. **Instalar dependencias**
```bash
npm install
```

3. **Iniciar servidor de desarrollo**
```bash
npm run dev
```

La aplicación estará disponible en `http://localhost`

4. **Build de producción**
```bash
npm run build
```

---

## 🧩 Módulos principales

### Punto de Venta (`/pos`)
Selección de productos por categoría, gestión de carrito y procesamiento de ventas. Usa estado local para el carrito y `useMutation` de TanStack Query para persistir cada venta.

### Dashboard (`/dashboard`)
Agrega y visualiza datos de ventas en tiempo real usando Recharts. Muestra alertas automáticas de stock bajo.

### Inventario (`/inventory`)
CRUD completo de ingredientes con validación automática de stock mínimo.

---

## 🗄️ API simulada

El proyecto no requiere backend. Los datos se persisten en `localStorage` del navegador:

- **Persistencia:** `localStorage`
- **Latencia simulada:** 300ms para representar estados de carga reales
- **Entidades:** `Product`, `Sale`, `Staff`, `Ingredient`
- **Seed data:** precarga datos de ejemplo en el primer inicio

Esto permite demostrar el comportamiento completo de la aplicación sin infraestructura adicional.

---

## 🎨 Sistema de diseño

Paleta de colores personalizada definida en `index.css`:

| Variable | Color | Uso |
|---|---|---|
| `--coffee-dark` | `#4a3b32` | Textos principales |
| `--coffee-medium` | `#8D6E63` | Acentos interactivos |
| `--coffee-light` | `#e6ded5` | Bordes y fondos sutiles |
| `--cream` | `#f8f5f2` | Fondo principal |
| `--gold` | `#D4AF37` | Elementos destacados |

---

## Autor

**Oscar Andrés Painen Briones**  
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Oscar%20Painen-blue?logo=linkedin)](https://www.linkedin.com/in/oscarpainenbriones/)

---

*Desarrollado con React 19, Vite y herramientas del ecosistema JavaScript.*