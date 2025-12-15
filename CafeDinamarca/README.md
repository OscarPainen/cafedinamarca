# Café Dinamarca - Sistema de Gestión

Este proyecto es una aplicación web moderna para la gestión integral de cafeterías. Incluye funcionalidades para Punto de Venta (POS), control de inventario, gestión de personal y un tablero de control (Dashboard) con estadísticas en tiempo real.

## 🚀 Tecnologías Principales

El proyecto está construido sobre un stack moderno y eficiente:

*   **Frontend Core**: [React 19](https://react.dev/) + [Vite](https://vitejs.dev/) (Rendimiento optimizado y HMR).
*   **Lenguaje**: Javascript (ES6+).
*   **Estilos**: [Tailwind CSS](https://tailwindcss.com/) (Utilidades) + Variables CSS para theming consistente (`--coffee-dark`, `--cream`, etc.).
*   **Componentes UI**:
    *   Arquitectura basada en componentes funcionales.
    *   [Radix UI](https://www.radix-ui.com/) (Primitivas accesibles headless) para componentes complejos como Dialogs, Selects, Tabs.
    *   [Lucide React](https://lucide.dev/) para iconos vectoriales consistentes.
*   **Gestión de Estado y Data**: [@tanstack/react-query](https://tanstack.com/query/latest) (Gestión de estado asíncrono, caching y sincronización de datos).
*   **Validación y Utilidades**: `clsx` y `tailwind-merge` para gestión dinámica de clases.
*   **Gráficos**: [Recharts](https://recharts.org/) para visualización de datos en el Dashboard.
*   **Enrutamiento**: `react-router-dom` v6+.

## 📂 Estructura del Proyecto

La estructura sigue un patrón modular y organizado:

```
src/
├── api/             # Capa de comunicación de datos
│   └── base44Client.js  # Cliente API simulado (Mock) usando LocalStorage
├── components/      # Componentes reutilizables
│   ├── ui/              # Componentes base (Botones, Inputs, Cards - estilo Shadcn)
│   ├── dashboard/       # Componentes específicos del Dashboard
│   └── pos/             # Componentes específicos del Punto de Venta
├── pages/           # Vistas principales de la aplicación
│   ├── Dashboard.jsx    # Tablero de control y estadísticas
│   ├── Home.jsx         # Página de inicio / Landing interna
│   ├── Inventory.jsx    # Gestión de ingredientes y stock
│   ├── POS.jsx          # Punto de Venta (Carrito, Checkout)
│   ├── Products.jsx     # Gestión de productos (CRUD)
│   ├── Sales.jsx        # Historial de ventas
│   └── Staff.jsx        # Gestión de empleados y roles
├── entities/        # Definiciones de esquema / tipos (Documentación)
├── Layout.jsx       # Layout principal (Sidebar + Contenedor de contenido)
└── utils.js         # Funciones de utilidad globales (cn, formatters)
```

## 🛠️ Instalación y Ejecución

1.  **Requisitos Previos**:
    *   Node.js (versión 18+ recomendada)
    *   npm

2.  **Instalar dependencias**:
    ```bash
    npm install
    ```

3.  **Iniciar servidor de desarrollo**:
    ```bash
    npm run dev
    ```
    La aplicación estará disponible típicamente en `http://localhost:5173`.

4.  **Compilar para producción**:
    ```bash
    npm run build
    ```

## 🧩 Módulos Principales

### 1. Punto de Venta (POS)
*   **Ruta**: `/pos`
*   **Funcionalidad**: Permite seleccionar productos por categoría, añadirlos a un carrito, ajustar cantidades y procesar ventas.
*   **Técnico**: Utiliza estado local complejo para el carrito y `useMutation` para persistir la venta.

### 2. Dashboard
*   **Ruta**: `/dashboard`
*   **Funcionalidad**: Muestra KPIs críticos (Ventas diarias, Productos más vendidos, Alertas de Stock bajo).
*   **Técnico**: Agrega datos en tiempo real procesando las ventas almacenadas mediante `recharts`.

### 3. Inventario
*   **Ruta**: `/inventory`
*   **Funcionalidad**: CRUD de ingredientes, control de stock mínimo y proveedores.
*   **Técnico**: Validación de stock bajo automática.

### 4. API Simulada (`base44Client.js`)
Dado que es un entorno de demostración, el backend se simula completamente en el frontend:
*   **Persistencia**: Usa `localStorage` del navegador.
*   **Latencia**: Simula retardos de red (300ms) para demostrar estados de carga (loading states) en la UI.
*   **Entidades**: `Product`, `Sale`, `Staff`, `Ingredient`.
*   **Seed Data**: Al iniciarse por primera vez, precarga datos de ejemplo.

## 🎨 Sistema de Diseño

El proyecto utiliza una paleta de colores personalizada definida en `index.css`:
*   `--coffee-dark` (#4a3b32): Primario, textos fuertes.
*   `--coffee-medium` (#8D6E63): Secundario, acentos interactivos.
*   `--coffee-light` (#e6ded5): Bordes, fondos sutiles.
*   `--cream` (#f8f5f2): Fondo principal de la aplicación.
*   `--gold` (#D4AF37): Elementos destacados y premium.

---
Desarrollado para Café Dinamarca.
