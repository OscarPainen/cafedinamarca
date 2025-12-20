import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, AlertTriangle, Package, Pencil } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

export default function Inventory() {
    const [showDialog, setShowDialog] = useState(false);
    const [editingIngredient, setEditingIngredient] = useState(null);
    const [formData, setFormData] = useState({
        name: "",
        unit: "kg",
        current_stock: 0,
        min_stock: 10,
        unit_cost: 0,
        supplier: ""
    });
    const queryClient = useQueryClient();

    const { data: ingredients = [], isLoading } = useQuery({
        queryKey: ['ingredients'],
        queryFn: () => base44.entities.Ingredient.list('name'),
    });

    const createMutation = useMutation({
        mutationFn: (data) => base44.entities.Ingredient.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ingredients'] });
            setShowDialog(false);
            resetForm();
            toast.success("Insumo agregado exitosamente");
        },
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => base44.entities.Ingredient.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ingredients'] });
            setShowDialog(false);
            resetForm();
            toast.success("Insumo actualizado exitosamente");
        },
    });

    const resetForm = () => {
        setFormData({
            name: "",
            unit: "kg",
            current_stock: 0,
            min_stock: 10,
            unit_cost: 0,
            supplier: ""
        });
        setEditingIngredient(null);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (editingIngredient) {
            updateMutation.mutate({ id: editingIngredient.id, data: formData });
        } else {
            createMutation.mutate(formData);
        }
    };

    const handleEdit = (ingredient) => {
        setEditingIngredient(ingredient);
        setFormData({
            name: ingredient.name,
            unit: ingredient.unit,
            current_stock: ingredient.current_stock,
            min_stock: ingredient.min_stock,
            unit_cost: ingredient.unit_cost || 0,
            supplier: ingredient.supplier || ""
        });
        setShowDialog(true);
    };

    const lowStockCount = ingredients.filter(ing => ing.current_stock <= ing.min_stock).length;
    const totalValue = ingredients.reduce((sum, ing) =>
        sum + (ing.current_stock * (ing.unit_cost || 0)), 0
    );

    return (
        <div className="p-4 md:p-8 min-h-screen" style={{ backgroundColor: 'var(--coffee-dark)' }}>
            <div className="max-w-7xl mx-auto space-y-6">
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-3xl font-bold mb-2 text-[var(--coffee-white)]">
                            Gestión de Inventario
                        </h1>
                        <p className="text-[var(--coffee-light)]">Control y seguimiento de insumos</p>
                    </div>
                    <Dialog open={showDialog} onOpenChange={(open) => {
                        setShowDialog(open);
                        if (!open) resetForm();
                    }}>
                        <DialogTrigger asChild>
                            <Button
                                className="shadow-lg text-[var(--coffee-dark)] font-bold"
                                style={{ background: 'linear-gradient(135deg, var(--coffee-accent), #f59e0b)' }}
                            >
                                <Plus className="w-4 h-4 mr-2" />
                                Agregar Insumo
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-md bg-[var(--coffee-beans)] border-[var(--coffee-medium)] text-[var(--coffee-cream)]">
                            <DialogHeader>
                                <DialogTitle className="text-[var(--coffee-white)]">
                                    {editingIngredient ? "Editar Insumo" : "Nuevo Insumo"}
                                </DialogTitle>
                            </DialogHeader>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="space-y-2">
                                    <Label className="text-[var(--coffee-light)]">Nombre del Insumo</Label>
                                    <Input
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="Ej: Café en grano"
                                        required
                                        className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label className="text-[var(--coffee-light)]">Unidad</Label>
                                        <Select
                                            value={formData.unit}
                                            onValueChange={(value) => setFormData({ ...formData, unit: value })}
                                        >
                                            <SelectTrigger className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="bg-[var(--coffee-beans)] border-[var(--coffee-medium)] text-[var(--coffee-cream)]">
                                                <SelectItem value="kg">Kilogramos</SelectItem>
                                                <SelectItem value="g">Gramos</SelectItem>
                                                <SelectItem value="L">Litros</SelectItem>
                                                <SelectItem value="ml">Mililitros</SelectItem>
                                                <SelectItem value="unidades">Unidades</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[var(--coffee-light)]">Stock Actual</Label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            value={formData.current_stock}
                                            onChange={(e) => setFormData({ ...formData, current_stock: parseFloat(e.target.value) })}
                                            required
                                            className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]"
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label className="text-[var(--coffee-light)]">Stock Mínimo</Label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            value={formData.min_stock}
                                            onChange={(e) => setFormData({ ...formData, min_stock: parseFloat(e.target.value) })}
                                            required
                                            className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[var(--coffee-light)]">Costo Unitario</Label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            value={formData.unit_cost}
                                            onChange={(e) => setFormData({ ...formData, unit_cost: parseFloat(e.target.value) })}
                                            className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]"
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[var(--coffee-light)]">Proveedor</Label>
                                    <Input
                                        value={formData.supplier}
                                        onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                                        placeholder="Nombre del proveedor"
                                        className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]"
                                    />
                                </div>
                                <Button
                                    type="submit"
                                    className="w-full font-bold text-[var(--coffee-dark)]"
                                    style={{ background: 'linear-gradient(135deg, var(--coffee-accent), #f59e0b)' }}
                                    disabled={createMutation.isPending || updateMutation.isPending}
                                >
                                    {editingIngredient ? "Actualizar" : "Agregar"}
                                </Button>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>

                <div className="grid md:grid-cols-3 gap-6">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                    >
                        <Card className="border border-[var(--coffee-medium)] shadow-lg bg-[var(--coffee-beans)]">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-xl bg-blue-900/20">
                                        <Package className="w-6 h-6 text-blue-400" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-[var(--coffee-light)]">Total Insumos</p>
                                        <p className="text-2xl font-bold text-[var(--coffee-white)]">
                                            {ingredients.length}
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
                        <Card className="border border-[var(--coffee-medium)] shadow-lg bg-[var(--coffee-beans)]">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-xl bg-red-900/20">
                                        <AlertTriangle className="w-6 h-6 text-red-400" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-[var(--coffee-light)]">Stock Bajo</p>
                                        <p className="text-2xl font-bold text-red-400">
                                            {lowStockCount}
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
                        <Card className="border border-[var(--coffee-medium)] shadow-lg bg-[var(--coffee-beans)]">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-xl bg-green-900/20">
                                        <Package className="w-6 h-6 text-green-400" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-[var(--coffee-light)]">Valor Total</p>
                                        <p className="text-2xl font-bold text-[var(--coffee-white)]">
                                            ${totalValue.toFixed(2)}
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>
                </div>

                <Card className="border-0 shadow-lg bg-[var(--coffee-beans)] ring-1 ring-[var(--coffee-medium)]">
                    <CardHeader className="border-b border-[var(--coffee-medium)] bg-[var(--coffee-dark)]/50">
                        <CardTitle className="text-[var(--coffee-white)]">
                            Lista de Insumos
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] hover:bg-[var(--coffee-dark)]">
                                        <TableHead className="text-[var(--coffee-light)]">Insumo</TableHead>
                                        <TableHead className="text-[var(--coffee-light)]">Stock Actual</TableHead>
                                        <TableHead className="text-[var(--coffee-light)]">Stock Mínimo</TableHead>
                                        <TableHead className="text-[var(--coffee-light)]">Costo Unit.</TableHead>
                                        <TableHead className="text-[var(--coffee-light)]">Valor Total</TableHead>
                                        <TableHead className="text-[var(--coffee-light)]">Proveedor</TableHead>
                                        <TableHead className="text-[var(--coffee-light)]">Estado</TableHead>
                                        <TableHead className="text-[var(--coffee-light)]">Acciones</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {ingredients.map((ing) => (
                                        <TableRow key={ing.id} className="border-[var(--coffee-medium)] hover:bg-[var(--coffee-dark)]/50">
                                            <TableCell className="font-medium text-[var(--coffee-cream)]">{ing.name}</TableCell>
                                            <TableCell className="text-[var(--coffee-cream)]">
                                                {ing.current_stock} {ing.unit}
                                            </TableCell>
                                            <TableCell className="text-[var(--coffee-light)]">
                                                {ing.min_stock} {ing.unit}
                                            </TableCell>
                                            <TableCell className="text-[var(--coffee-cream)]">${ing.unit_cost?.toFixed(2) || "0.00"}</TableCell>
                                            <TableCell className="font-semibold text-[var(--coffee-cream)]">
                                                ${(ing.current_stock * (ing.unit_cost || 0)).toFixed(2)}
                                            </TableCell>
                                            <TableCell className="text-[var(--coffee-light)]">
                                                {ing.supplier || "-"}
                                            </TableCell>
                                            <TableCell>
                                                {ing.current_stock <= ing.min_stock ? (
                                                    <Badge className="bg-red-900/30 text-red-400 border-red-500/50">
                                                        Stock Bajo
                                                    </Badge>
                                                ) : (
                                                    <Badge className="bg-green-900/30 text-green-400 border-green-500/50">
                                                        OK
                                                    </Badge>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => handleEdit(ing)}
                                                    className="text-[var(--coffee-light)] hover:text-[var(--coffee-accent)] hover:bg-[var(--coffee-medium)]/20"
                                                >
                                                    <Pencil className="w-4 h-4" />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}