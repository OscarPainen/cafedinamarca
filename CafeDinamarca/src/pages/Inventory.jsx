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
        <div className="p-4 md:p-8 min-h-screen" style={{ backgroundColor: 'var(--bg-main)' }}>
            <div className="max-w-7xl mx-auto space-y-6">
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--coffee-dark)' }}>
                            Gestión de Inventario
                        </h1>
                        <p className="text-gray-600">Control y seguimiento de insumos</p>
                    </div>
                    <Dialog open={showDialog} onOpenChange={(open) => {
                        setShowDialog(open);
                        if (!open) resetForm();
                    }}>
                        <DialogTrigger asChild>
                            <Button
                                className="shadow-lg"
                                style={{ background: 'linear-gradient(135deg, var(--gold), #D4AF37)' }}
                            >
                                <Plus className="w-4 h-4 mr-2" />
                                Agregar Insumo
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-md">
                            <DialogHeader>
                                <DialogTitle>
                                    {editingIngredient ? "Editar Insumo" : "Nuevo Insumo"}
                                </DialogTitle>
                            </DialogHeader>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="space-y-2">
                                    <Label>Nombre del Insumo</Label>
                                    <Input
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="Ej: Café en grano"
                                        required
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label>Unidad</Label>
                                        <Select
                                            value={formData.unit}
                                            onValueChange={(value) => setFormData({ ...formData, unit: value })}
                                        >
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="kg">Kilogramos</SelectItem>
                                                <SelectItem value="g">Gramos</SelectItem>
                                                <SelectItem value="L">Litros</SelectItem>
                                                <SelectItem value="ml">Mililitros</SelectItem>
                                                <SelectItem value="unidades">Unidades</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Stock Actual</Label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            value={formData.current_stock}
                                            onChange={(e) => setFormData({ ...formData, current_stock: parseFloat(e.target.value) })}
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label>Stock Mínimo</Label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            value={formData.min_stock}
                                            onChange={(e) => setFormData({ ...formData, min_stock: parseFloat(e.target.value) })}
                                            required
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Costo Unitario</Label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            value={formData.unit_cost}
                                            onChange={(e) => setFormData({ ...formData, unit_cost: parseFloat(e.target.value) })}
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label>Proveedor</Label>
                                    <Input
                                        value={formData.supplier}
                                        onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                                        placeholder="Nombre del proveedor"
                                    />
                                </div>
                                <Button
                                    type="submit"
                                    className="w-full"
                                    style={{ background: 'linear-gradient(135deg, var(--coffee-medium), var(--coffee-dark))' }}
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
                        <Card className="border-0 shadow-lg">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-xl bg-blue-100">
                                        <Package className="w-6 h-6 text-blue-600" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-600">Total Insumos</p>
                                        <p className="text-2xl font-bold" style={{ color: 'var(--coffee-dark)' }}>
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
                        <Card className="border-0 shadow-lg">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-xl bg-red-100">
                                        <AlertTriangle className="w-6 h-6 text-red-600" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-600">Stock Bajo</p>
                                        <p className="text-2xl font-bold text-red-600">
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
                        <Card className="border-0 shadow-lg">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-xl bg-green-100">
                                        <Package className="w-6 h-6 text-green-600" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-600">Valor Total</p>
                                        <p className="text-2xl font-bold" style={{ color: 'var(--gold)' }}>
                                            ${totalValue.toFixed(2)}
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
                            Lista de Insumos
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-gray-50">
                                        <TableHead>Insumo</TableHead>
                                        <TableHead>Stock Actual</TableHead>
                                        <TableHead>Stock Mínimo</TableHead>
                                        <TableHead>Costo Unit.</TableHead>
                                        <TableHead>Valor Total</TableHead>
                                        <TableHead>Proveedor</TableHead>
                                        <TableHead>Estado</TableHead>
                                        <TableHead>Acciones</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {ingredients.map((ing) => (
                                        <TableRow key={ing.id}>
                                            <TableCell className="font-medium">{ing.name}</TableCell>
                                            <TableCell>
                                                {ing.current_stock} {ing.unit}
                                            </TableCell>
                                            <TableCell className="text-gray-500">
                                                {ing.min_stock} {ing.unit}
                                            </TableCell>
                                            <TableCell>${ing.unit_cost?.toFixed(2) || "0.00"}</TableCell>
                                            <TableCell className="font-semibold">
                                                ${(ing.current_stock * (ing.unit_cost || 0)).toFixed(2)}
                                            </TableCell>
                                            <TableCell className="text-gray-500">
                                                {ing.supplier || "-"}
                                            </TableCell>
                                            <TableCell>
                                                {ing.current_stock <= ing.min_stock ? (
                                                    <Badge className="bg-red-100 text-red-700 border-red-200">
                                                        Stock Bajo
                                                    </Badge>
                                                ) : (
                                                    <Badge className="bg-green-100 text-green-700 border-green-200">
                                                        OK
                                                    </Badge>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => handleEdit(ing)}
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