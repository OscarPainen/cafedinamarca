import React from "react";
import { Link, useLocation, Outlet } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Coffee, LayoutDashboard, ShoppingCart, Package, Receipt, Users } from "lucide-react";
import {
    Sidebar,
    SidebarContent,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarHeader,
    SidebarFooter,
    SidebarProvider,
    SidebarTrigger,
} from "@/components/ui/sidebar";

const navigationItems = [
    {
        title: "Dashboard",
        url: createPageUrl("Dashboard"),
        icon: LayoutDashboard,
    },
    {
        title: "Punto de Venta",
        url: createPageUrl("POS"),
        icon: ShoppingCart,
    },
    {
        title: "Productos",
        url: createPageUrl("Products"),
        icon: Coffee,
    },
    {
        title: "Inventario",
        url: createPageUrl("Inventory"),
        icon: Package,
    },
    {
        title: "Ventas",
        url: createPageUrl("Sales"),
        icon: Receipt,
    },
    {
        title: "Personal",
        url: createPageUrl("Staff"),
        icon: Users,
    },
];

export default function Layout() {
    const location = useLocation();

    return (
        <SidebarProvider>
            <div className="min-h-screen flex w-full bg-[var(--coffee-dark)]">
                <Sidebar className="border-r border-[var(--coffee-medium)] w-64 flex-shrink-0 bg-[var(--coffee-beans)]">
                    <SidebarHeader
                        className="border-b border-[var(--sli-line-color)] p-6"
                        style={{ backgroundColor: 'var(--coffee-dark)' }}
                    >
                        <div className="flex items-center gap-3">
                            {/* Logo oficial desde public/ */}
                            <img
                                src="/cafelogo.jpeg"
                                alt="Del Reino Coffee Logo"
                                className="w-15 h-15 rounded-xl object-cover"
                            />
                            <div>
                                <h2 className="font-bold text-lg text-white">Del Reino Coffee</h2>
                                <p className="text-xs" style={{ color: 'var(--coffee-cream)' }}>
                                    Café con sabor a evangelio
                                </p>
                            </div>
                        </div>
                    </SidebarHeader>

                    <SidebarContent className="p-3 bg-[var(--coffee-beans)]">
                        <SidebarGroup>
                            <SidebarGroupLabel className="text-xs font-semibold uppercase tracking-wider px-3 py-2 text-[var(--coffee-light)]">
                                Navegación
                            </SidebarGroupLabel>
                            <SidebarGroupContent>
                                <SidebarMenu>
                                    {navigationItems.map((item) => {
                                        const isActive = location.pathname === item.url;
                                        return (
                                            <SidebarMenuItem key={item.title}>
                                                <SidebarMenuButton
                                                    asChild
                                                    className={`transition-all duration-200 rounded-xl mb-1 ${isActive
                                                        ? 'text-[var(--coffee-white)] shadow-md font-bold'
                                                        : 'hover:bg-[var(--coffee-medium)]/30 text-[var(--coffee-light)] hover:text-[var(--coffee-white)]'
                                                        }`}
                                                    style={isActive ? {
                                                        background: 'linear-gradient(135deg, var(--coffee-medium), var(--coffee-light))',
                                                        borderLeft: '4px solid var(--coffee-accent)'
                                                    } : {}}
                                                >
                                                    <Link to={item.url} className="flex items-center gap-3 px-4 py-3">
                                                        <item.icon className={`w-5 h-5 ${isActive ? 'text-[var(--coffee-accent)]' : ''}`} />
                                                        <span className="font-medium">{item.title}</span>
                                                    </Link>
                                                </SidebarMenuButton>
                                            </SidebarMenuItem>
                                        );
                                    })}
                                </SidebarMenu>
                            </SidebarGroupContent>
                        </SidebarGroup>
                    </SidebarContent>

                    <SidebarFooter className="border-t border-[var(--coffee-medium)] p-4 bg-[var(--coffee-beans)]">
                        <div className="flex items-center gap-3 px-3 py-2 rounded-xl bg-[var(--coffee-dark)] border border-[var(--coffee-medium)]/30">
                            <div className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--coffee-medium)] text-white shadow-sm">
                                <span className="font-semibold text-sm">A</span>
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="font-semibold text-sm text-[var(--coffee-cream)]">Admin</p>
                                <p className="text-xs text-[var(--coffee-accent)]">Del Reino Coffee</p>
                            </div>
                        </div>
                    </SidebarFooter>
                </Sidebar>

                <main className="flex-1 flex flex-col min-w-0 bg-[var(--coffee-dark)]">
                    <header className="bg-[var(--coffee-beans)] border-b border-[var(--coffee-medium)] px-6 py-4 md:hidden flex items-center justify-between sticky top-0 z-20 shadow-md">
                        <div className="flex items-center gap-4">
                            <SidebarTrigger className="text-[var(--coffee-accent)] hover:bg-[var(--coffee-medium)]/20 p-2 rounded-lg transition-colors" />
                            <Coffee className="w-6 h-6 text-[var(--coffee-accent)]" />
                            <h1 className="text-xl font-bold text-[var(--coffee-white)]">Del Reino Coffee</h1>
                        </div>
                    </header>

                    <div className="flex-1 overflow-auto p-6 bg-[pattern-bg]">
                        <Outlet />
                    </div>
                </main>
            </div>
        </SidebarProvider>
    );
}