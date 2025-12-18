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
            {/* 
        Mapping user-requested color placeholders to our 'sli-*' palette:
        --coffee-dark   -> var(--sli-dark)
        --coffee-medium -> var(--sli-teal)
        --coffee-light  -> var(--sli-grey)
        --cream         -> var(--sli-wp-light-grey)
        --gold          -> var(--sli-gold)
        --bg-main       -> var(--sli-wp-bg)
      */}
            <div className="min-h-screen flex w-full" style={{ backgroundColor: 'var(--sli-wp-bg)' }}>
                {/* Sidebar Border Color mapped to sli-line-color for consistency */}
                <Sidebar className="border-r border-[var(--sli-line-color)] w-64 flex-shrink-0">
                    <SidebarHeader className="border-b border-[var(--sli-line-color)] p-6" style={{ backgroundColor: 'var(--sli-dark)' }}>
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                                style={{ background: 'linear-gradient(135deg, var(--sli-gold), #D4AF37)' }}>
                                <Coffee className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h2 className="font-bold text-lg text-white">Del Reino Coffee</h2>
                                <p className="text-xs" style={{ color: 'var(--sli-barely-grey)' }}>Sistema de Gestión</p>
                            </div>
                        </div>
                    </SidebarHeader>

                    <SidebarContent className="p-3 bg-white">
                        <SidebarGroup>
                            <SidebarGroupLabel className="text-xs font-semibold uppercase tracking-wider px-3 py-2"
                                style={{ color: 'var(--sli-teal)' }}>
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
                                                        ? 'text-white shadow-lg font-bold'
                                                        : 'hover:bg-[var(--sli-wp-light-grey)] text-[var(--sli-dark)]'
                                                        }`}
                                                    style={isActive ? {
                                                        background: 'linear-gradient(135deg, var(--sli-teal), var(--sli-green))'
                                                    } : {}}
                                                >
                                                    <Link to={item.url} className="flex items-center gap-3 px-4 py-3">
                                                        <item.icon className="w-5 h-5" />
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

                    <SidebarFooter className="border-t border-[var(--sli-line-color)] p-4 bg-white">
                        <div className="flex items-center gap-3 px-3 py-2 rounded-xl"
                            style={{ backgroundColor: 'var(--sli-wp-light-grey)' }}>
                            <div className="w-9 h-9 rounded-full flex items-center justify-center"
                                style={{ backgroundColor: 'var(--sli-teal)' }}>
                                <span className="text-white font-semibold text-sm">A</span>
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="font-semibold text-sm" style={{ color: 'var(--sli-dark)' }}>Admin</p>
                                <p className="text-xs" style={{ color: 'var(--sli-grey)' }}>Cafetería</p>
                            </div>
                        </div>
                    </SidebarFooter>
                </Sidebar>

                <main className="flex-1 flex flex-col min-w-0">
                    <header className="bg-white border-b border-[var(--sli-line-color)] px-6 py-4 md:hidden">
                        <div class Name="flex items-center gap-4">
                            <SidebarTrigger className="hover:bg-[var(--sli-wp-light-grey)] p-2 rounded-lg transition-colors duration-200" />
                            <Coffee className="w-6 h-6" style={{ color: 'var(--sli-teal)' }} />
                            <h1 className="text-xl font-bold" style={{ color: 'var(--sli-dark)' }}>Del Reino Coffee</h1>
                        </div>
                    </header>

                    <div className="flex-1 overflow-auto p-6">
                        <Outlet />
                    </div>
                </main>
            </div>
        </SidebarProvider>
    );
}