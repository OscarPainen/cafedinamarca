
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, Coffee, TrendingUp, Package, AlertTriangle } from "lucide-react";
import { format, startOfDay, subDays } from "date-fns";
import { es } from "date-fns/locale";
import StatCard from "../components/dashboard/StatCard";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';

export default function Dashboard() {
    const { data: sales = [], isLoading: salesLoading } = useQuery({
        queryKey: ['sales'],
        queryFn: () => base44.entities.Sale.list('-created_date'),
    });

    const { data: products = [] } = useQuery({
        queryKey: ['products'],
        queryFn: () => base44.entities.Product.list(),
    });

    const { data: ingredients = [] } = useQuery({
        queryKey: ['ingredients'],
        queryFn: () => base44.entities.Ingredient.list(),
    });

    const today = startOfDay(new Date());
    const todaySales = sales.filter(sale =>
        startOfDay(new Date(sale.created_date)).getTime() === today.getTime()
    );

    const yesterday = startOfDay(subDays(new Date(), 1));
    const yesterdaySales = sales.filter(sale =>
        startOfDay(new Date(sale.created_date)).getTime() === yesterday.getTime()
    );

    const todayRevenue = todaySales.reduce((sum, sale) => sum + (sale.cash_received || 0), 0);
    const yesterdayRevenue = yesterdaySales.reduce((sum, sale) => sum + (sale.cash_received || 0), 0);
    const revenueTrend = yesterdayRevenue > 0
        ? (((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100).toFixed(1) + '%'
        : '0%';

    const totalSalesCount = todaySales.length;
    const yesterdaySalesCount = yesterdaySales.length;
    const salesTrend = yesterdaySalesCount > 0
        ? (((totalSalesCount - yesterdaySalesCount) / yesterdaySalesCount) * 100).toFixed(1) + '%'
        : '0%';

    const lowStockIngredients = ingredients.filter(ing => ing.current_stock <= ing.min_stock);

    const last7Days = Array.from({ length: 7 }, (_, i) => {
        const date = subDays(new Date(), 6 - i);
        const daySales = sales.filter(sale =>
            startOfDay(new Date(sale.created_date)).getTime() === startOfDay(date).getTime()
        );
        return {
            day: format(date, 'EEE', { locale: es }),
            ventas: daySales.length,
            ingresos: daySales.reduce((sum, sale) => sum + (sale.cash_received || 0), 0)
        };
    });

    const topProducts = products.map(product => {
        const productSales = sales.reduce((count, sale) => {
            const items = sale.items?.filter(item => item.product_id === product.id) || [];
            return count + items.reduce((sum, item) => sum + item.quantity, 0);
        }, 0);
        return { name: product.name, cantidad: productSales };
    }).sort((a, b) => b.cantidad - a.cantidad).slice(0, 5);

    return (
        <div className="p-4 md:p-8 min-h-screen bg-[var(--coffee-dark)]">
            <div className="max-w-7xl mx-auto space-y-8">
                <div>
                    <h1 className="text-4xl font-bold mb-2 text-[var(--coffee-white)]">
                        Dashboard
                    </h1>
                    <p className="text-[var(--coffee-light)]">
                        {format(new Date(), "EEEE, d 'de' MMMM 'de' yyyy", { locale: es })}
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <StatCard
                        title="Ingresos del Día"
                        value={`$${todayRevenue.toFixed(2)}`}
                        icon={DollarSign}
                        trend={revenueTrend}
                        trendUp={todayRevenue >= yesterdayRevenue}
                        color="bg-[#2d5a27]" // custom green for dark mode
                        className="bg-[var(--coffee-beans)] border-[var(--coffee-medium)] text-[var(--coffee-cream)]"
                    />
                    <StatCard
                        title="Ventas del Día"
                        value={totalSalesCount}
                        icon={Coffee}
                        trend={salesTrend}
                        trendUp={totalSalesCount >= yesterdaySalesCount}
                        color="bg-[#d97706]"
                    />
                    <StatCard
                        title="Productos Activos"
                        value={products.filter(p => p.active).length}
                        icon={TrendingUp}
                        color="bg-[#0369a1]"
                    />
                    <StatCard
                        title="Alertas de Stock"
                        value={lowStockIngredients.length}
                        icon={AlertTriangle}
                        color="bg-[#be123c]"
                    />
                </div>

                <div className="grid lg:grid-cols-2 gap-6">
                    <Card className="shadow-lg border-[var(--coffee-medium)] bg-[var(--coffee-beans)]">
                        <CardHeader className="border-b border-[var(--coffee-medium)] bg-[var(--coffee-dark)]">
                            <CardTitle className="flex items-center gap-2 text-[var(--coffee-accent)]">
                                <TrendingUp className="w-5 h-5" />
                                Ventas de la Semana
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-6">
                            <ResponsiveContainer width="100%" height={300}>
                                <LineChart data={last7Days}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="var(--coffee-medium)" opacity={0.3} />
                                    <XAxis dataKey="day" stroke="var(--coffee-light)" />
                                    <YAxis stroke="var(--coffee-light)" />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: 'var(--coffee-dark)',
                                            border: '1px solid var(--coffee-accent)',
                                            borderRadius: '8px',
                                            color: 'var(--coffee-cream)'
                                        }}
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="ingresos"
                                        stroke="var(--coffee-accent)"
                                        strokeWidth={3}
                                        dot={{ fill: 'var(--coffee-accent)', r: 5 }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>

                    <Card className="shadow-lg border-[var(--coffee-medium)] bg-[var(--coffee-beans)]">
                        <CardHeader className="border-b border-[var(--coffee-medium)] bg-[var(--coffee-dark)]">
                            <CardTitle className="flex items-center gap-2 text-[var(--coffee-accent)]">
                                <Coffee className="w-5 h-5" />
                                Productos Más Vendidos
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-6">
                            <ResponsiveContainer width="100%" height={300}>
                                <BarChart data={topProducts}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="var(--coffee-medium)" opacity={0.3} />
                                    <XAxis dataKey="name" stroke="var(--coffee-light)" />
                                    <YAxis stroke="var(--coffee-light)" />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: 'var(--coffee-dark)',
                                            border: '1px solid var(--coffee-accent)',
                                            borderRadius: '8px',
                                            color: 'var(--coffee-cream)'
                                        }}
                                    />
                                    <Bar dataKey="cantidad" fill="var(--coffee-medium)" radius={[8, 8, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                </div>

                {lowStockIngredients.length > 0 && (
                    <Card className="shadow-lg border-2 border-red-900/50 bg-red-950/20">
                        <CardHeader className="border-b border-red-900/30">
                            <CardTitle className="flex items-center gap-2 text-red-400">
                                <AlertTriangle className="w-5 h-5" />
                                Alertas de Inventario
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-6">
                            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {lowStockIngredients.map(ing => (
                                    <div key={ing.id} className="p-4 bg-[var(--coffee-dark)] rounded-xl border border-red-900/30">
                                        <h4 className="font-bold text-red-400 mb-1">{ing.name}</h4>
                                        <p className="text-sm text-red-300">
                                            Stock: {ing.current_stock} {ing.unit}
                                        </p>
                                        <p className="text-xs text-red-500">
                                            Mínimo: {ing.min_stock} {ing.unit}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        </div>
    );
}
