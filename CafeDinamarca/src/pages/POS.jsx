import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trash2, CreditCard, User, DollarSign } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import ProductCard from "../components/pos/ProductCard.jsx";
import CartItem from "../components/pos/CartItem.jsx";
import { toast } from "sonner";

export default function POS() {
    const [cart, setCart] = useState([]);
    const [activeCategory, setActiveCategory] = useState("all");
    const [paymentMethod, setPaymentMethod] = useState("Efectivo");
    const [notes, setNotes] = useState("");
    const [selectedStaff, setSelectedStaff] = useState("");
    const [cashReceived, setCashReceived] = useState("");
    const queryClient = useQueryClient();

    const { data: products = [] } = useQuery({
        queryKey: ['products'],
        queryFn: () => base44.entities.Product.filter({ active: true }),
    });

    const { data: staff = [] } = useQuery({
        queryKey: ['staff'],
        queryFn: () => base44.entities.Staff.filter({ active: true }),
    });

    const createSaleMutation = useMutation({
        mutationFn: (saleData) => base44.entities.Sale.create(saleData),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['sales'] });
            setCart([]);
            setNotes("");
            setCashReceived("");
            toast.success("¡Venta registrada exitosamente!");
        },
    });

    const filteredProducts = activeCategory === "all"
        ? products
        : products.filter(p => p.category === activeCategory);

    const addToCart = (product) => {
        const existingItem = cart.find(item => item.product_id === product.id);
        if (existingItem) {
            updateQuantity(product.id, existingItem.quantity + 1);
        } else {
            setCart([...cart, {
                product_id: product.id,
                product_name: product.name,
                quantity: 1
            }]);
        }
    };

    const updateQuantity = (productId, newQuantity) => {
        if (newQuantity <= 0) {
            removeFromCart(productId);
            return;
        }
        setCart(cart.map(item =>
            item.product_id === productId
                ? { ...item, quantity: newQuantity }
                : item
        ));
    };

    const removeFromCart = (productId) => {
        setCart(cart.filter(item => item.product_id !== productId));
    };

    const handleCheckout = async () => {
        if (cart.length === 0) {
            toast.error("El carrito está vacío");
            return;
        }

        if (!selectedStaff) {
            toast.error("Por favor selecciona quién realizó la venta");
            return;
        }

        if (!cashReceived || parseFloat(cashReceived) <= 0) {
            toast.error("Por favor ingresa el monto recibido");
            return;
        }

        const staffMember = staff.find(s => s.id === selectedStaff);
        const saleNumber = `V-${Date.now()}`;

        createSaleMutation.mutate({
            sale_number: saleNumber,
            staff_id: selectedStaff,
            staff_name: staffMember?.name || "Desconocido",
            items: cart,
            cash_received: parseFloat(cashReceived),
            payment_method: paymentMethod,
            notes
        });
    };

    return (
        <div className="p-4 md:p-6 min-h-screen" style={{ backgroundColor: 'var(--bg-main)' }}>
            <div className="max-w-[1600px] mx-auto">
                <div className="mb-6">
                    <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--coffee-dark)' }}>
                        Punto de Venta
                    </h1>
                    <p className="text-gray-600">Selecciona productos para agregar al carrito</p>
                </div>

                <div className="grid lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-6">
                        <Card className="border-0 shadow-lg">
                            <CardHeader className="border-b border-amber-100" style={{ backgroundColor: 'var(--cream)' }}>
                                <div className="flex justify-between items-center">
                                    <CardTitle style={{ color: 'var(--coffee-dark)' }}>Menú</CardTitle>
                                    <Tabs value={activeCategory} onValueChange={setActiveCategory}>
                                        <TabsList className="bg-white">
                                            <TabsTrigger value="all">Todos</TabsTrigger>
                                            <TabsTrigger value="Café">Café</TabsTrigger>
                                            <TabsTrigger value="Té">Té</TabsTrigger>
                                            <TabsTrigger value="Pastelería">Pastelería</TabsTrigger>
                                            <TabsTrigger value="Otros">Otros</TabsTrigger>
                                        </TabsList>
                                    </Tabs>
                                </div>
                            </CardHeader>
                            <CardContent className="p-6">
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                    {filteredProducts.map(product => (
                                        <ProductCard
                                            key={product.id}
                                            product={product}
                                            onAdd={addToCart}
                                        />
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="space-y-4">
                        <Card className="border-0 shadow-lg sticky top-4">
                            <CardHeader className="border-b border-amber-100" style={{ backgroundColor: 'var(--cream)' }}>
                                <CardTitle className="flex items-center gap-2" style={{ color: 'var(--coffee-dark)' }}>
                                    <CreditCard className="w-5 h-5" />
                                    Carrito
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-4">
                                <div className="space-y-3 max-h-[300px] overflow-y-auto mb-4">
                                    <AnimatePresence>
                                        {cart.length === 0 ? (
                                            <motion.div
                                                initial={{ opacity: 0 }}
                                                animate={{ opacity: 1 }}
                                                className="text-center py-12 text-gray-400"
                                            >
                                                <p>Carrito vacío</p>
                                                <p className="text-sm">Agrega productos del menú</p>
                                            </motion.div>
                                        ) : (
                                            cart.map(item => (
                                                <CartItem
                                                    key={item.product_id}
                                                    item={item}
                                                    onUpdateQuantity={updateQuantity}
                                                    onRemove={removeFromCart}
                                                />
                                            ))
                                        )}
                                    </AnimatePresence>
                                </div>

                                {cart.length > 0 && (
                                    <div className="space-y-4 pt-4 border-t-2 border-amber-200">
                                        <div className="space-y-2">
                                            <Label className="flex items-center gap-2">
                                                <User className="w-4 h-4" />
                                                Atendido por *
                                            </Label>
                                            <Select value={selectedStaff} onValueChange={setSelectedStaff}>
                                                <SelectTrigger className="border-amber-300">
                                                    <SelectValue placeholder="Seleccionar personal" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {staff.map(s => (
                                                        <SelectItem key={s.id} value={s.id}>
                                                            {s.name} - {s.role}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        <div className="space-y-2">
                                            <Label className="flex items-center gap-2">
                                                <DollarSign className="w-4 h-4" />
                                                Monto Recibido *
                                            </Label>
                                            <Input
                                                type="number"
                                                step="0.01"
                                                placeholder="Ingresa el monto en efectivo"
                                                value={cashReceived}
                                                onChange={(e) => setCashReceived(e.target.value)}
                                                className="border-amber-300 text-lg font-semibold"
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <Label>Método de Pago</Label>
                                            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                                                <SelectTrigger>
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="Efectivo">Efectivo</SelectItem>
                                                    <SelectItem value="Tarjeta">Tarjeta</SelectItem>
                                                    <SelectItem value="Transferencia">Transferencia</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        <div className="space-y-2">
                                            <Label>Notas (opcional)</Label>
                                            <Input
                                                placeholder="Ej: Sin azúcar"
                                                value={notes}
                                                onChange={(e) => setNotes(e.target.value)}
                                            />
                                        </div>

                                        <div className="pt-4 space-y-2">
                                            <Button
                                                className="w-full py-6 text-lg font-bold shadow-lg hover:shadow-xl"
                                                style={{
                                                    background: 'linear-gradient(135deg, var(--gold), #D4AF37)',
                                                    color: 'white'
                                                }}
                                                onClick={handleCheckout}
                                                disabled={createSaleMutation.isPending}
                                            >
                                                {createSaleMutation.isPending ? "Procesando..." : "Completar Venta"}
                                            </Button>
                                            <Button
                                                variant="outline"
                                                className="w-full border-red-300 text-red-600 hover:bg-red-50"
                                                onClick={() => setCart([])}
                                            >
                                                <Trash2 className="w-4 h-4 mr-2" />
                                                Limpiar Carrito
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </div>
    );
}