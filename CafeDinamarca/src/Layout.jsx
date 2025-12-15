import React from 'react';
import { useLocation, Link, Outlet } from 'react-router-dom';
import {
    LayoutDashboard,
    Store,
    ShoppingCart,
    Package,
    Users,
    ChartBar,
    Menu
} from 'lucide-react';
import { cn, createPageUrl } from '@/utils';

const navigationItems = [
    {
        title: "Dashboard",
        url: createPageUrl("Dashboard"),
        icon: LayoutDashboard,
    },
    {
        title: "Punto de Venta",
        url: createPageUrl("POS"),
        icon: Store,
    },
    {
        title: "Ventas",
        url: createPageUrl("Sales"),
        icon: ShoppingCart,
    },
    {
        title: "Productos",
        url: createPageUrl("Products"),
        icon: Package,
    },
    {
        title: "Inventario",
        url: createPageUrl("Inventory"),
        icon: ChartBar,
    },
    {
        title: "Personal",
        url: createPageUrl("Staff"),
        icon: Users,
    },
];

const SidebarItem = ({ item, isActive }) => {
    const Icon = item.icon;
    return (
        <Link
            to={item.url}
            className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-sm font-medium",
                isActive
                    ? "bg-[var(--coffee-medium)] text-[var(--cream)]"
                    : "text-[var(--coffee-dark)] hover:bg-[var(--coffee-light)] hover:text-[var(--coffee-dark)]"
            )}
        >
            <Icon className="w-4 h-4" />
            <span>{item.title}</span>
        </Link>
    );
};

export default function Layout() {
    const location = useLocation();

    return (
        <div className="min-h-screen bg-[var(--cream)] flex">
            {/* Sidebar */}
            <aside className="w-64 bg-white border-r border-[var(--coffee-light)] flex-shrink-0 hidden md:flex flex-col">
                <div className="p-6 border-b border-[var(--coffee-light)]">
                    <h1 className="text-xl font-bold text-[var(--coffee-dark)]">Café Dinamarca</h1>
                </div>
                <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
                    {navigationItems.map((item) => (
                        <SidebarItem
                            key={item.title}
                            item={item}
                            isActive={location.pathname === item.url}
                        />
                    ))}
                </nav>
                <div className="p-4 border-t border-[var(--coffee-light)]">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[var(--coffee-medium)] flex items-center justify-center text-[var(--cream)] text-sm font-bold">
                            A
                        </div>
                        <div>
                            <p className="text-sm font-medium text-[var(--coffee-dark)]">Admin</p>
                            <p className="text-xs text-gray-500">Gerente</p>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
                {/* Mobile Header */}
                <header className="md:hidden h-16 bg-white border-b border-[var(--coffee-light)] flex items-center px-4 justify-between">
                    <h1 className="text-lg font-bold text-[var(--coffee-dark)]">Café Dinamarca</h1>
                    <button className="p-2 text-[var(--coffee-dark)]">
                        <Menu className="w-6 h-6" />
                    </button>
                </header>

                <div className="flex-1 overflow-y-auto p-6 md:p-8">
                    <Outlet />
                </div>
            </main>
        </div>
    );
}