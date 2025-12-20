import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { format, parseISO, startOfMonth, endOfMonth, isWithinInterval } from "date-fns";
import { es } from "date-fns/locale";
import { Receipt, Calendar, CreditCard, User, Download, Pencil, Trash2, Filter } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import * as XLSX from 'xlsx';
import { toast } from "sonner";

export default function Sales() {
    const queryClient = useQueryClient();
    const [selectedMonth, setSelectedMonth] = useState(format(new Date(), "yyyy-MM"));

    // Edit State
    const [editingSale, setEditingSale] = useState(null);
    const [editForm, setEditForm] = useState({ total_amount: "", payment_method: "", notes: "" });
    const [isEditOpen, setIsEditOpen] = useState(false);

    // Delete State
    const [deletingSaleId, setDeletingSaleId] = useState(null);
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);

    // Fetch Sales
    const { data: sales = [], isLoading } = useQuery({
        queryKey: ['sales'],
        queryFn: () => base44.entities.Sale.list('-created_date'),
    });

    // Filtering
    const filteredSales = sales.filter(sale => {
        if (!sale.created_date) return false;
        return sale.created_date.startsWith(selectedMonth);
    });

    // Stats Calculation
    const totalSales = filteredSales.length;
    const totalIncome = filteredSales.reduce((sum, sale) => sum + (sale.total_amount || 0), 0);
    const averageSale = totalSales > 0 ? totalIncome / totalSales : 0;

    // Mutations
    const updateSaleMutation = useMutation({
        mutationFn: ({ id, data }) => base44.entities.Sale.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['sales'] });
            setIsEditOpen(false);
            toast.success("Venta actualizada correctamente");
        },
    });

    const deleteSaleMutation = useMutation({
        mutationFn: (id) => base44.entities.Sale.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['sales'] });
            setIsDeleteOpen(false);
            toast.success("Venta eliminada correctamente");
        },
    });

    // Handlers
    const handleEditClick = (sale) => {
        setEditingSale(sale);
        setEditForm({
            total_amount: sale.total_amount || sale.cash_received || 0,
            payment_method: sale.payment_method,
            notes: sale.notes || ""
        });
        setIsEditOpen(true);
    };

    const handleSaveEdit = () => {
        if (!editingSale) return;
        updateSaleMutation.mutate({
            id: editingSale.id,
            data: {
                total_amount: parseFloat(editForm.total_amount),
                cash_received: parseFloat(editForm.total_amount), // Assuming cash received updates with total for simplicity unless split
                payment_method: editForm.payment_method,
                notes: editForm.notes
            }
        });
    };

    const handleDeleteClick = (id) => {
        setDeletingSaleId(id);
        setIsDeleteOpen(true);
    };

    const handleConfirmDelete = () => {
        if (deletingSaleId) {
            deleteSaleMutation.mutate(deletingSaleId);
        }
    };

    const handleExportExcel = () => {
        if (filteredSales.length === 0) {
            toast.error("No hay datos para exportar en este mes");
            return;
        }

        const wb = XLSX.utils.book_new();

        // 1. Transaction Log (Detalle Venta)
        const logData = filteredSales.map(sale => ({
            "Fecha": format(parseISO(sale.created_date), "dd/MM/yyyy HH:mm"),
            "N° Venta": sale.sale_number,
            "Vendedor": sale.staff_name,
            "Método Pago": sale.payment_method,
            "Total": sale.total_amount || sale.cash_received,
            "Notas": sale.notes || ""
        }));
        const wsLog = XLSX.utils.json_to_sheet(logData);
        XLSX.utils.book_append_sheet(wb, wsLog, "Registro de Ventas");

        // 2. Product Summary (Detalle Productos)
        const productStats = {};
        filteredSales.forEach(sale => {
            if (sale.items && Array.isArray(sale.items)) {
                sale.items.forEach(item => {
                    const name = item.product_name;
                    if (!productStats[name]) {
                        productStats[name] = { quantity: 0, revenue: 0 };
                    }
                    productStats[name].quantity += item.quantity;
                    // Note: Revenue per product is tricky with manual total, 
                    // we'll estimated it if item price exists, otherwise just count quantity
                    // or pro-rate. For now, just listing quantities is safer/requested.
                });
            }
        });
        const productsData = Object.entries(productStats).map(([name, stats]) => ({
            "Producto": name,
            "Cantidad Vendida": stats.quantity
        }));
        const wsProducts = XLSX.utils.json_to_sheet(productsData);
        XLSX.utils.book_append_sheet(wb, wsProducts, "Productos Vendidos");

        // 3. General Summary (Resumen)
        const summaryData = [
            { "Concepto": "Total Ventas (Cantidad)", "Valor": totalSales },
            { "Concepto": "Ingresos Totales", "Valor": totalIncome },
            { "Concepto": "Promedio por Venta", "Valor": averageSale },
            { "Concepto": "", "Valor": "" },
            { "Concepto": "Desglose por Pago", "Valor": "" }
        ];

        // Payment breakdown
        const paymentStats = filteredSales.reduce((acc, curr) => {
            const method = curr.payment_method || "Desconocido";
            acc[method] = (acc[method] || 0) + (curr.total_amount || 0);
            return acc;
        }, {});

        Object.entries(paymentStats).forEach(([method, amount]) => {
            summaryData.push({ "Concepto": method, "Valor": amount });
        });

        const wsSummary = XLSX.utils.json_to_sheet(summaryData);
        XLSX.utils.book_append_sheet(wb, wsSummary, "Resumen General");

        // Save file
        XLSX.writeFile(wb, `Reporte_Ventas_${selectedMonth}.xlsx`);
        toast.success("Reporte Excel descargado");
    };

    const paymentMethodColors = {
        Efectivo: "bg-green-100 text-green-800 border-green-200",
        Tarjeta: "bg-blue-100 text-blue-800 border-blue-200",
        Transferencia: "bg-purple-100 text-purple-800 border-purple-200"
    };

    return (
        <div className="p-4 md:p-8 min-h-screen bg-[var(--coffee-dark)]">
            <div className="max-w-7xl mx-auto space-y-6">

                {/* Header & Controls */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold mb-2 text-[var(--coffee-white)]">
                            Historial de Ventas
                        </h1>
                        <p className="text-[var(--coffee-light)]">Registro completo de transacciones</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="relative">
                            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--coffee-light)]" />
                            <Input
                                type="month"
                                value={selectedMonth}
                                onChange={(e) => setSelectedMonth(e.target.value)}
                                className="pl-9 bg-[var(--coffee-beans)] border-[var(--coffee-medium)] text-[var(--coffee-white)] w-48"
                            />
                        </div>
                        <Button
                            onClick={handleExportExcel}
                            className="bg-green-600 hover:bg-green-700 text-white gap-2"
                        >
                            <Download className="w-4 h-4" />
                            Exportar Excel
                        </Button>
                    </div>
                </div>

                {/* Stat Cards */}
                <div className="grid md:grid-cols-3 gap-6">
                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                        <Card className="border border-[var(--coffee-medium)] shadow-lg bg-[var(--coffee-beans)]">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-xl bg-amber-900/20">
                                        <Receipt className="w-6 h-6 text-[var(--coffee-accent)]" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-[var(--coffee-light)]">Total Ventas ({selectedMonth})</p>
                                        <p className="text-2xl font-bold text-[var(--coffee-white)]">{totalSales}</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>

                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                        <Card className="border border-[var(--coffee-medium)] shadow-lg bg-[var(--coffee-beans)]">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-xl bg-green-900/20">
                                        <CreditCard className="w-6 h-6 text-green-400" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-[var(--coffee-light)]">Ingresos Totales</p>
                                        <p className="text-2xl font-bold text-[var(--coffee-white)]">
                                            ${totalIncome.toFixed(2)}
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>

                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                        <Card className="border border-[var(--coffee-medium)] shadow-lg bg-[var(--coffee-beans)]">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-xl bg-blue-900/20">
                                        <Calendar className="w-6 h-6 text-blue-400" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-[var(--coffee-light)]">Promedio por Venta</p>
                                        <p className="text-2xl font-bold text-[var(--coffee-white)]">
                                            ${averageSale.toFixed(2)}
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>
                </div>

                {/* Table */}
                <Card className="border-0 shadow-lg bg-[var(--coffee-beans)] ring-1 ring-[var(--coffee-medium)]">
                    <CardHeader className="border-b border-[var(--coffee-medium)] bg-[var(--coffee-dark)]/50">
                        <CardTitle className="text-[var(--coffee-white)]">
                            Historial Completo
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] hover:bg-[var(--coffee-dark)]">
                                        <TableHead className="text-[var(--coffee-light)]">No. Venta</TableHead>
                                        <TableHead className="text-[var(--coffee-light)]">Fecha</TableHead>
                                        <TableHead className="text-[var(--coffee-light)]">Atendido Por</TableHead>
                                        <TableHead className="text-[var(--coffee-light)]">Productos</TableHead>
                                        <TableHead className="text-[var(--coffee-light)]">Método de Pago</TableHead>
                                        <TableHead className="text-[var(--coffee-light)]">Total Recibido</TableHead>
                                        <TableHead className="text-[var(--coffee-light)]">Notas</TableHead>
                                        <TableHead className="text-[var(--coffee-light)] text-right">Acciones</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredSales.map((sale) => (
                                        <TableRow key={sale.id} className="border-[var(--coffee-medium)] hover:bg-[var(--coffee-dark)]/50">
                                            <TableCell className="font-medium text-[var(--coffee-cream)]">
                                                {sale.sale_number}
                                            </TableCell>
                                            <TableCell className="text-[var(--coffee-cream)]">
                                                {format(parseISO(sale.created_date), "dd MMM, HH:mm", { locale: es })}
                                            </TableCell>
                                            <TableCell className="text-[var(--coffee-cream)]">
                                                <div className="flex items-center gap-2">
                                                    <User className="w-4 h-4 text-[var(--coffee-light)]" />
                                                    <span className="font-medium">{sale.staff_name}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-[var(--coffee-cream)]">
                                                <div className="space-y-1">
                                                    {sale.items?.slice(0, 3).map((item, idx) => (
                                                        <div key={idx} className="text-xs">
                                                            {item.quantity}x {item.product_name}
                                                        </div>
                                                    ))}
                                                    {sale.items?.length > 3 && <span className="text-xs text-[var(--coffee-light)]">...</span>}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge className={`${paymentMethodColors[sale.payment_method]} border`}>
                                                    {sale.payment_method}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="font-bold text-lg text-[var(--coffee-white)]">
                                                ${(sale.total_amount || sale.cash_received || 0).toFixed(2)}
                                            </TableCell>
                                            <TableCell className="text-[var(--coffee-light)] text-sm max-w-[150px] truncate">
                                                {sale.notes || "-"}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Button
                                                        variant="ghost" size="icon"
                                                        className="h-8 w-8 text-[var(--coffee-light)] hover:text-[var(--coffee-accent)] hover:bg-[var(--coffee-dark)]"
                                                        onClick={() => handleEditClick(sale)}
                                                    >
                                                        <Pencil className="w-4 h-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost" size="icon"
                                                        className="h-8 w-8 text-red-400 hover:text-red-300 hover:bg-red-900/20"
                                                        onClick={() => handleDeleteClick(sale.id)}
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                    {filteredSales.length === 0 && (
                                        <TableRow>
                                            <TableCell colSpan={8} className="text-center py-12 text-[var(--coffee-light)]">
                                                <div className="flex flex-col items-center gap-2">
                                                    <Filter className="w-8 h-8 opacity-50" />
                                                    <p>No se encontraron ventas en {selectedMonth}</p>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>

                {/* Edit Dialog */}
                <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                    <DialogContent className="bg-[var(--coffee-beans)] border-[var(--coffee-medium)] text-[var(--coffee-white)]">
                        <DialogHeader>
                            <DialogTitle>Editar Venta</DialogTitle>
                            <DialogDescription className="text-[var(--coffee-light)]">
                                Modifica los detalles de la transacción.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                            <div className="space-y-2">
                                <Label>Total Pagado</Label>
                                <div className="relative">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--coffee-light)]">$</span>
                                    <Input
                                        type="number"
                                        value={editForm.total_amount}
                                        onChange={(e) => setEditForm({ ...editForm, total_amount: e.target.value })}
                                        className="pl-8 bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]"
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label>Método de Pago</Label>
                                <Select
                                    value={editForm.payment_method}
                                    onValueChange={(val) => setEditForm({ ...editForm, payment_method: val })}
                                >
                                    <SelectTrigger className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="bg-[var(--coffee-beans)] border-[var(--coffee-medium)] text-[var(--coffee-white)]">
                                        <SelectItem value="Efectivo">Efectivo</SelectItem>
                                        <SelectItem value="Tarjeta">Tarjeta</SelectItem>
                                        <SelectItem value="Transferencia">Transferencia</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label>Notas</Label>
                                <Input
                                    value={editForm.notes}
                                    onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                                    className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]"
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button variant="ghost" onClick={() => setIsEditOpen(false)} className="text-[var(--coffee-light)] hover:text-[var(--coffee-white)]">Cancelar</Button>
                            <Button onClick={handleSaveEdit} className="bg-[var(--coffee-accent)] text-[var(--coffee-dark)] hover:bg-[#d97706]">Guardar Cambios</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* Delete Confirmation Dialog */}
                <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
                    <DialogContent className="bg-[var(--coffee-beans)] border-[var(--coffee-medium)] text-[var(--coffee-white)]">
                        <DialogHeader>
                            <DialogTitle className="text-red-400">Eliminar Venta</DialogTitle>
                            <DialogDescription className="text-[var(--coffee-light)]">
                                ¿Estás seguro de que deseas eliminar esta venta permanentemente? Esta acción no se puede deshacer.
                            </DialogDescription>
                        </DialogHeader>
                        <DialogFooter>
                            <Button variant="ghost" onClick={() => setIsDeleteOpen(false)} className="text-[var(--coffee-light)]">Cancelar</Button>
                            <Button
                                variant="destructive"
                                onClick={handleConfirmDelete}
                                className="bg-red-900/50 hover:bg-red-900 text-red-200 border border-red-800"
                            >
                                Sí, Eliminar
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

            </div>
        </div>
    );
}