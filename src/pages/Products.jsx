import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Coffee, Pencil, X } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

export default function Products() {
    const [showDialog, setShowDialog] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [formData, setFormData] = useState({
        name: "",
        category: "Café",
        cost: 0,
        image_url: "",
        active: true,
        ingredients: []
    });
    const [selectedIngredient, setSelectedIngredient] = useState("");
    const [ingredientQuantity, setIngredientQuantity] = useState("");
    const queryClient = useQueryClient();

    const { data: products = [] } = useQuery({
        queryKey: ['products'],
        queryFn: () => base44.entities.Product.list('name'),
    });

    const { data: ingredients = [] } = useQuery({
        queryKey: ['ingredients'],
        queryFn: () => base44.entities.Ingredient.list('name'),
    });

    const createMutation = useMutation({
        mutationFn: (data) => base44.entities.Product.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['products'] });
            setShowDialog(false);
            resetForm();
            toast.success("Producto agregado exitosamente");
        },
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => base44.entities.Product.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['products'] });
            setShowDialog(false);
            resetForm();
            toast.success("Producto actualizado exitosamente");
        },
    });

    const resetForm = () => {
        setFormData({
            name: "",
            category: "Café",
            cost: 0,
            image_url: "",
            active: true,
            ingredients: []
        });
        setEditingProduct(null);
        setSelectedIngredient("");
        setIngredientQuantity("");
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (editingProduct) {
            updateMutation.mutate({ id: editingProduct.id, data: formData });
        } else {
            createMutation.mutate(formData);
        }
    };

    const handleEdit = (product) => {
        setEditingProduct(product);
        setFormData({
            name: product.name,
            category: product.category,
            cost: product.cost || 0,
            image_url: product.image_url || "",
            active: product.active,
            ingredients: product.ingredients || []
        });
        setShowDialog(true);
    };

    const addIngredient = () => {
        if (!selectedIngredient || !ingredientQuantity || parseFloat(ingredientQuantity) <= 0) {
            toast.error("Selecciona un insumo y cantidad válida");
            return;
        }

        const ingredient = ingredients.find(i => i.id === selectedIngredient);
        if (!ingredient) return;

        const newIngredient = {
            ingredient_id: ingredient.id,
            ingredient_name: ingredient.name,
            quantity: parseFloat(ingredientQuantity),
            unit: ingredient.unit
        };

        setFormData({
            ...formData,
            ingredients: [...formData.ingredients, newIngredient]
        });

        setSelectedIngredient("");
        setIngredientQuantity("");
    };

    const removeIngredient = (index) => {
        setFormData({
            ...formData,
            ingredients: formData.ingredients.filter((_, i) => i !== index)
        });
    };

    const toggleActive = (product) => {
        updateMutation.mutate({
            id: product.id,
            data: { ...product, active: !product.active }
        });
    };

    const categoryColors = {
        "Café": "bg-amber-100 text-amber-800 border-amber-200",
        "Té": "bg-green-100 text-green-800 border-green-200",
        "Pastelería": "bg-pink-100 text-pink-800 border-pink-200",
        "Otros": "bg-blue-100 text-blue-800 border-blue-200"
    };

    const activeProducts = products.filter(p => p.active);
    const inactiveProducts = products.filter(p => !p.active);

    return (
        <div className="p-4 md:p-8 min-h-screen" style={{ backgroundColor: 'var(--coffee-dark)' }}>
            <div className="max-w-7xl mx-auto space-y-6">
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-3xl font-bold mb-2 text-[var(--coffee-white)]">
                            Gestión de Productos
                        </h1>
                        <p className="text-[var(--coffee-light)]">Administra la carta del café</p>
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
                                Agregar Producto
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-[var(--coffee-beans)] border-[var(--coffee-medium)] text-[var(--coffee-cream)]">
                            <DialogHeader>
                                <DialogTitle className="text-[var(--coffee-white)]">
                                    {editingProduct ? "Editar Producto" : "Nuevo Producto"}
                                </DialogTitle>
                            </DialogHeader>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label className="text-[var(--coffee-light)]">Nombre del Producto</Label>
                                        <Input
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            placeholder="Ej: Café Americano"
                                            required
                                            className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[var(--coffee-light)]">Categoría</Label>
                                        <Select
                                            value={formData.category}
                                            onValueChange={(value) => setFormData({ ...formData, category: value })}
                                        >
                                            <SelectTrigger className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="bg-[var(--coffee-beans)] border-[var(--coffee-medium)] text-[var(--coffee-cream)]">
                                                <SelectItem value="Café">Café</SelectItem>
                                                <SelectItem value="Té">Té</SelectItem>
                                                <SelectItem value="Pastelería">Pastelería</SelectItem>
                                                <SelectItem value="Otros">Otros</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label className="text-[var(--coffee-light)]">URL de Imagen (opcional)</Label>
                                    <Input
                                        value={formData.image_url}
                                        onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                                        placeholder="https://..."
                                        className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]"
                                    />
                                </div>

                                <div className="space-y-3">
                                    <Label className="text-base font-semibold text-[var(--coffee-white)]">Insumos Requeridos</Label>
                                    <div className="flex gap-2">
                                        <Select value={selectedIngredient} onValueChange={setSelectedIngredient}>
                                            <SelectTrigger className="flex-1 bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]">
                                                <SelectValue placeholder="Seleccionar insumo" />
                                            </SelectTrigger>
                                            <SelectContent className="bg-[var(--coffee-beans)] border-[var(--coffee-medium)] text-[var(--coffee-cream)]">
                                                {ingredients.map(ing => (
                                                    <SelectItem key={ing.id} value={ing.id}>
                                                        {ing.name} ({ing.unit})
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            placeholder="Cantidad"
                                            value={ingredientQuantity}
                                            onChange={(e) => setIngredientQuantity(e.target.value)}
                                            className="w-32 bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]"
                                        />
                                        <Button type="button" onClick={addIngredient} variant="outline" className="border-[var(--coffee-medium)] text-[var(--coffee-accent)] hover:bg-[var(--coffee-medium)] hover:text-[var(--coffee-white)]">
                                            <Plus className="w-4 h-4" />
                                        </Button>
                                    </div>

                                    <div className="space-y-2 max-h-48 overflow-y-auto">
                                        {formData.ingredients.map((ing, index) => (
                                            <div key={index} className="flex items-center justify-between p-3 bg-[var(--coffee-dark)]/50 rounded-lg border border-[var(--coffee-medium)]">
                                                <span className="text-sm font-medium text-[var(--coffee-cream)]">
                                                    {ing.ingredient_name}: {ing.quantity} {ing.unit}
                                                </span>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => removeIngredient(index)}
                                                    className="text-red-400 hover:text-red-300 hover:bg-red-900/20"
                                                >
                                                    <X className="w-4 h-4" />
                                                </Button>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {editingProduct && (
                                    <div className="flex items-center space-x-2">
                                        <input
                                            type="checkbox"
                                            id="active"
                                            checked={formData.active}
                                            onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                                            className="rounded border-[var(--coffee-medium)] bg-[var(--coffee-dark)]"
                                        />
                                        <Label htmlFor="active" className="cursor-pointer text-[var(--coffee-light)]">
                                            Producto activo
                                        </Label>
                                    </div>
                                )}

                                <Button
                                    type="submit"
                                    className="w-full font-bold text-[var(--coffee-dark)]"
                                    style={{ background: 'linear-gradient(135deg, var(--coffee-accent), #f59e0b)' }}
                                    disabled={createMutation.isPending || updateMutation.isPending}
                                >
                                    {editingProduct ? "Actualizar" : "Agregar"}
                                </Button>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>

                <Card className="border-0 shadow-lg bg-[var(--coffee-beans)] ring-1 ring-[var(--coffee-medium)]">
                    <CardHeader className="border-b border-[var(--coffee-medium)] bg-[var(--coffee-dark)]/50">
                        <CardTitle className="text-[var(--coffee-white)]">
                            Productos Activos
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6">
                        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {activeProducts.map((product) => (
                                <motion.div
                                    key={product.id}
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    className="rounded-xl border border-[var(--coffee-medium)] bg-[var(--coffee-dark)] hover:border-[var(--coffee-accent)] hover:shadow-lg transition-all overflow-hidden"
                                >
                                    {product.image_url && (
                                        <div className="h-48 overflow-hidden">
                                            <img
                                                src={product.image_url}
                                                alt={product.name}
                                                className="w-full h-full object-cover"
                                            />
                                        </div>
                                    )}
                                    <div className="p-5">
                                        <div className="flex items-start justify-between mb-3">
                                            <div className="flex-1">
                                                <h3 className="font-bold text-lg mb-2 text-[var(--coffee-cream)]">
                                                    {product.name}
                                                </h3>
                                                <Badge className={`${categoryColors[product.category]} border`}>
                                                    {product.category}
                                                </Badge>
                                            </div>
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => handleEdit(product)}
                                                className="text-[var(--coffee-light)] hover:text-[var(--coffee-accent)] hover:bg-[var(--coffee-medium)]/20"
                                            >
                                                <Pencil className="w-4 h-4" />
                                            </Button>
                                        </div>

                                        {product.ingredients && product.ingredients.length > 0 && (
                                            <div className="mb-3">
                                                <p className="text-xs font-semibold text-[var(--coffee-accent)] mb-1">Insumos:</p>
                                                <div className="space-y-1">
                                                    {product.ingredients.map((ing, idx) => (
                                                        <p key={idx} className="text-xs text-[var(--coffee-light)]">
                                                            • {ing.ingredient_name}: {ing.quantity}{ing.unit}
                                                        </p>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        <Button
                                            size="sm"
                                            variant="outline"
                                            className="w-full border-red-500/50 text-red-400 hover:bg-red-900/20 hover:text-red-300 mt-4"
                                            onClick={() => toggleActive(product)}
                                        >
                                            Desactivar
                                        </Button>
                                    </div>
                                </motion.div>
                            ))}
                            {activeProducts.length === 0 && (
                                <div className="col-span-full text-center py-8 text-[var(--coffee-light)]">
                                    No hay productos activos
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {inactiveProducts.length > 0 && (
                    <Card className="border-0 shadow-lg bg-[var(--coffee-beans)]/50 ring-1 ring-[var(--coffee-medium)]">
                        <CardHeader className="border-b border-[var(--coffee-medium)] bg-[var(--coffee-dark)]/30">
                            <CardTitle className="text-[var(--coffee-light)]">
                                Productos Inactivos
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-6">
                            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {inactiveProducts.map((product) => (
                                    <motion.div
                                        key={product.id}
                                        initial={{ opacity: 0, scale: 0.95 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        className="rounded-xl border border-[var(--coffee-medium)] bg-[var(--coffee-dark)] opacity-75 overflow-hidden"
                                    >
                                        {product.image_url && (
                                            <div className="h-48 overflow-hidden grayscale">
                                                <img
                                                    src={product.image_url}
                                                    alt={product.name}
                                                    className="w-full h-full object-cover"
                                                />
                                            </div>
                                        )}
                                        <div className="p-5">
                                            <div className="flex items-start justify-between mb-3">
                                                <div>
                                                    <h3 className="font-bold text-lg text-[var(--coffee-light)] mb-2">
                                                        {product.name}
                                                    </h3>
                                                    <Badge className="bg-[var(--coffee-medium)] text-[var(--coffee-cream)] border-[var(--coffee-light)]">
                                                        {product.category}
                                                    </Badge>
                                                </div>
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => handleEdit(product)}
                                                    className="text-[var(--coffee-light)]"
                                                >
                                                    <Pencil className="w-4 h-4" />
                                                </Button>
                                            </div>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="w-full border-green-500/50 text-green-400 hover:bg-green-900/20 hover:text-green-300 mt-4"
                                                onClick={() => toggleActive(product)}
                                            >
                                                Reactivar
                                            </Button>
                                        </div>
                                    </motion.div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        </div>
    );
}