import React from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Receipt, Calendar, CreditCard, User } from "lucide-react";
import { motion } from "framer-motion";

export default function Sales() {
    const { data: sales = [], isLoading } = useQuery({
        queryKey: ['sales'],
        queryFn: () => base44.entities.Sale.list('-created_date'),
    });

    const paymentMethodColors = {
        Efectivo: "bg-green-100 text-green-800 border-green-200",
        Tarjeta: "bg-blue-100 text-blue-800 border-blue-200",
        Transferencia: "bg-purple-100 text-purple-800 border-purple-200"
    };

    return (
        <div className="p-4 md:p-8 min-h-screen" style={{ backgroundColor: 'var(--bg-main)' }}>
            <div className="max-w-7xl mx-auto space-y-6">
                <div>
                    <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--coffee-dark)' }}>
                        Historial de Ventas
                    </h1>
                    <p className="text-gray-600">Registro completo de todas las transacciones</p>
                </div>

                <div className="grid md:grid-cols-3 gap-6">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                    >
                        <Card className="border-0 shadow-lg">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-xl bg-amber-100">
                                        <Receipt className="w-6 h-6" style={{ color: 'var(--gold)' }} />
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-600">Total Ventas</p>
                                        <p className="text-2xl font-bold" style={{ color: 'var(--coffee-dark)' }}>
                                            {sales.length}
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                    >
                        <Card className="border-0 shadow-lg">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-xl bg-green-100">
                                        <CreditCard className="w-6 h-6 text-green-600" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-600">Ingresos Totales</p>
                                        <p className="text-2xl font-bold" style={{ color: 'var(--gold)' }}>
                                            ${sales.reduce((sum, sale) => sum + (sale.cash_received || 0), 0).toFixed(2)}
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                    >
                        <Card className="border-0 shadow-lg">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-xl bg-blue-100">
                                        <Calendar className="w-6 h-6 text-blue-600" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-600">Promedio por Venta</p>
                                        <p className="text-2xl font-bold" style={{ color: 'var(--coffee-dark)' }}>
                                            ${sales.length > 0
                                                ? (sales.reduce((sum, sale) => sum + (sale.cash_received || 0), 0) / sales.length).toFixed(2)
                                                : "0.00"
                                            }
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>
                </div>

                <Card className="border-0 shadow-lg">
                    <CardHeader className="border-b border-amber-100" style={{ backgroundColor: 'var(--cream)' }}>
                        <CardTitle style={{ color: 'var(--coffee-dark)' }}>
                            Historial Completo
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-gray-50">
                                        <TableHead>No. Venta</TableHead>
                                        <TableHead>Fecha</TableHead>
                                        <TableHead>Atendido Por</TableHead>
                                        <TableHead>Productos</TableHead>
                                        <TableHead>Método de Pago</TableHead>
                                        <TableHead>Total Recibido</TableHead>
                                        <TableHead>Notas</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {sales.map((sale) => (
                                        <TableRow key={sale.id} className="hover:bg-amber-50 transition-colors">
                                            <TableCell className="font-medium">
                                                {sale.sale_number}
                                            </TableCell>
                                            <TableCell>
                                                {format(new Date(sale.created_date), "dd MMM yyyy, HH:mm", { locale: es })}
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    <User className="w-4 h-4 text-gray-400" />
                                                    <span className="font-medium">{sale.staff_name}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="space-y-1">
                                                    {sale.items?.map((item, idx) => (
                                                        <div key={idx} className="text-sm">
                                                            {item.quantity}x {item.product_name}
                                                        </div>
                                                    ))}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge className={`${paymentMethodColors[sale.payment_method]} border`}>
                                                    {sale.payment_method}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="font-bold text-lg" style={{ color: 'var(--gold)' }}>
                                                ${(sale.cash_received || 0).toFixed(2)}
                                            </TableCell>
                                            <TableCell className="text-gray-500 text-sm">
                                                {sale.notes || "-"}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                    {sales.length === 0 && (
                                        <TableRow>
                                            <TableCell colSpan={7} className="text-center py-8 text-gray-400">
                                                No hay ventas registradas
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}