import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trash2, CreditCard, User, DollarSign, Search, ShoppingBag } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import ProductCard from "../components/pos/ProductCard.jsx";
import CartItem from "../components/pos/CartItem.jsx";
import { toast } from "sonner";
import { cn } from "@/utils";

export default function POS() {
    const [cart, setCart] = useState([]);
    const [activeCategory, setActiveCategory] = useState("all");
    const [paymentMethod, setPaymentMethod] = useState("Efectivo");
    const [notes, setNotes] = useState("");
    const [selectedStaff, setSelectedStaff] = useState("");
    const [manualTotal, setManualTotal] = useState("");
    const [cashReceived, setCashReceived] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const queryClient = useQueryClient();

    const { data: products = [] } = useQuery({
        queryKey: ['products'],
        queryFn: () => base44.entities.Product.filter({ active: true }),
    });

    const { data: staff = [] } = useQuery({
        queryKey: ['staff'],
        queryFn: () => base44.entities.Staff.filter({ active: true }),
    });

    // Fetch existing sales to calculate correlative
    const { data: existingSales = [] } = useQuery({
        queryKey: ['sales'],
        queryFn: () => base44.entities.Sale.list(),
    });

    const createSaleMutation = useMutation({
        mutationFn: (saleData) => base44.entities.Sale.create(saleData),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['sales'] });
            setCart([]);
            setNotes("");
            setCashReceived("");
            setManualTotal("");
            toast.success("¡Venta registrada exitosamente!");
        },
    });

    const filteredProducts = products.filter(p => {
        const matchesCategory = activeCategory === "all" || p.category === activeCategory;
        const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCategory && matchesSearch;
    });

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

    const generateSaleNumber = (method) => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const dateStr = `${year}${month}${day}`;

        // Count sales for today
        const salesToday = existingSales.filter(sale => {
            if (!sale.created_date) return false;
            const saleDate = new Date(sale.created_date);
            return saleDate.getFullYear() === year &&
                saleDate.getMonth() === now.getMonth() &&
                saleDate.getDate() === now.getDate();
        });

        const correlative = String(salesToday.length + 1).padStart(3, '0');

        let letter = 'E'; // Default Efectivo
        if (method === 'Transferencia') letter = 'T';
        if (method === 'Tarjeta') letter = 'C';

        return `${letter}-${dateStr}-${correlative}`;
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

        if (!manualTotal || parseFloat(manualTotal) <= 0) {
            toast.error("Por favor ingresa el monto total a pagar");
            return;
        }

        const staffMember = staff.find(s => s.id === selectedStaff);
        const saleNumber = generateSaleNumber(paymentMethod);

        createSaleMutation.mutate({
            sale_number: saleNumber,
            staff_id: selectedStaff,
            staff_name: staffMember?.name || "Desconocido",
            items: cart,
            total_amount: parseFloat(manualTotal), // Use manual total
            cash_received: parseFloat(cashReceived) || parseFloat(manualTotal), // Default to exact amount if cash not specified
            payment_method: paymentMethod,
            notes
        });
    };

    return (
        <div className="h-[calc(100vh-6rem)] md:h-[calc(100vh-4rem)] flex flex-col gap-6 bg-[var(--coffee-dark)] p-4 rounded-xl">
            <div className="flex justify-between items-center flex-shrink-0">
                <div>
                    <h1 className="text-3xl font-extrabold text-[var(--coffee-white)]">Punto de Venta</h1>
                    <p className="font-medium mt-1 text-[var(--coffee-light)]">Gestiona tus pedidos y ventas</p>
                </div>
                <div className="flex items-center gap-3 bg-[var(--coffee-beans)] px-4 py-2 rounded-xl shadow-md border border-[var(--coffee-medium)]">
                    <div className="p-2 rounded-lg bg-[var(--coffee-dark)]">
                        <User className="w-5 h-5 text-[var(--coffee-accent)]" />
                    </div>
                    <Select value={selectedStaff} onValueChange={setSelectedStaff}>
                        <SelectTrigger className="border-0 focus:ring-0 w-[180px] bg-transparent font-medium shadow-none text-[var(--coffee-cream)]">
                            <SelectValue placeholder="Seleccionar vendedor" />
                        </SelectTrigger>
                        <SelectContent align="end" className="bg-[var(--coffee-beans)] border-[var(--coffee-medium)] text-[var(--coffee-cream)]">
                            {staff.map(s => (
                                <SelectItem key={s.id} value={s.id} className="focus:bg-[var(--coffee-medium)] focus:text-[var(--coffee-white)]">
                                    {s.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0">
                {/* Left Panel: Menu & Products */}
                <div className="lg:col-span-8 flex flex-col gap-6 min-h-0 h-full">
                    {/* Filters Bar */}
                    <div className="bg-[var(--coffee-beans)] p-2 rounded-xl shadow-sm border border-[var(--coffee-medium)] flex items-center justify-between flex-wrap gap-4 flex-shrink-0">
                        <Tabs value={activeCategory} onValueChange={setActiveCategory} className="w-auto">
                            <TabsList className="p-1 h-auto gap-1 bg-[var(--coffee-dark)]">
                                <TabsTrigger value="all" className="data-[state=active]:bg-[var(--coffee-accent)] data-[state=active]:text-[var(--coffee-dark)] text-[var(--coffee-light)] rounded-lg px-4 py-2 transition-all">
                                    Todos
                                </TabsTrigger>
                                <TabsTrigger value="Café" className="data-[state=active]:bg-[var(--coffee-accent)] data-[state=active]:text-[var(--coffee-dark)] text-[var(--coffee-light)] rounded-lg px-4 py-2 transition-all">Café</TabsTrigger>
                                <TabsTrigger value="Té" className="data-[state=active]:bg-[var(--coffee-accent)] data-[state=active]:text-[var(--coffee-dark)] text-[var(--coffee-light)] rounded-lg px-4 py-2 transition-all">Té</TabsTrigger>
                                <TabsTrigger value="Pastelería" className="data-[state=active]:bg-[var(--coffee-accent)] data-[state=active]:text-[var(--coffee-dark)] text-[var(--coffee-light)] rounded-lg px-4 py-2 transition-all">Pastelería</TabsTrigger>
                                <TabsTrigger value="Otros" className="data-[state=active]:bg-[var(--coffee-accent)] data-[state=active]:text-[var(--coffee-dark)] text-[var(--coffee-light)] rounded-lg px-4 py-2 transition-all">Otros</TabsTrigger>
                            </TabsList>
                        </Tabs>
                        <div className="relative w-full md:w-64">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[var(--coffee-light)] w-4 h-4" />
                            <Input
                                className="pl-9 border-[var(--coffee-medium)] focus:bg-[var(--coffee-dark)] text-[var(--coffee-cream)] transition-colors rounded-lg bg-[var(--coffee-dark)]"
                                placeholder="Buscar producto..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Products Grid */}
                    <Card className="flex-1 border-0 shadow-md bg-[var(--coffee-beans)] rounded-2xl overflow-hidden flex flex-col border-[var(--coffee-medium)]">
                        <CardContent className="p-6 overflow-y-auto flex-1 scrollbar-thin scrollbar-thumb-[var(--coffee-accent)] scrollbar-track-[var(--coffee-dark)]">
                            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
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

                {/* Right Panel: Cart */}
                <div className="lg:col-span-4 flex flex-col h-full min-h-0">
                    <Card className="flex-1 border-0 shadow-lg bg-[var(--coffee-beans)] rounded-2xl overflow-hidden flex flex-col ring-1 ring-[var(--coffee-medium)]">
                        {/* Cart Header */}
                        <div className="p-5 bg-gradient-to-r from-[var(--coffee-medium)] to-[var(--coffee-light)] border-b border-[var(--coffee-medium)] flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-[var(--coffee-dark)]/20">
                                <ShoppingBag className="w-5 h-5 text-white" />
                            </div>
                            <h2 className="font-bold text-lg text-white">Orden Actual</h2>
                            <div className="ml-auto text-xs font-medium px-2.5 py-1 rounded-full border border-[var(--coffee-dark)]/20 bg-[var(--coffee-dark)]/10 text-white">
                                {cart.length} items
                            </div>
                        </div>

                        {/* Cart Items */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0 bg-[var(--coffee-dark)]/50">
                            <AnimatePresence>
                                {cart.length === 0 ? (
                                    <motion.div
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        className="h-full flex flex-col items-center justify-center text-center p-8 space-y-4"
                                    >
                                        <div className="w-24 h-24 rounded-full flex items-center justify-center bg-[var(--coffee-beans)]">
                                            <ShoppingBag className="w-10 h-10 text-[var(--coffee-medium)]" />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-lg text-[var(--coffee-light)]">Carrito vacío</p>
                                            <p className="text-sm max-w-[200px] mx-auto mt-1 text-[var(--coffee-medium)]">Selecciona productos del menú para comenzar una orden.</p>
                                        </div>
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

                        {/* Cart Footer / Checkout */}
                        <div className="p-5 border-t border-[var(--coffee-medium)] space-y-4 shadow-lg z-10 bg-[var(--coffee-beans)]">
                            {/* Manual Total Input */}
                            <div className="space-y-1.5 pb-2">
                                <Label className="text-sm font-bold text-[var(--coffee-white)]">Total a Pagar</Label>
                                <div className="relative">
                                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--coffee-accent)]" />
                                    <Input
                                        type="number"
                                        className="pl-10 h-12 text-xl bg-[var(--coffee-dark)] border-[var(--coffee-medium)] font-bold text-[var(--coffee-white)] focus:ring-[var(--coffee-accent)]"
                                        placeholder="0.00"
                                        value={manualTotal}
                                        onChange={(e) => setManualTotal(e.target.value)}
                                        autoFocus
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-medium ml-1 text-[var(--coffee-light)]">Pago</Label>
                                    <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                                        <SelectTrigger className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-cream)]">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="bg-[var(--coffee-beans)] border-[var(--coffee-medium)] text-[var(--coffee-cream)]">
                                            <SelectItem value="Efectivo">Efectivo (Cash)</SelectItem>
                                            <SelectItem value="Tarjeta">Tarjeta (Card)</SelectItem>
                                            <SelectItem value="Transferencia">Transferencia</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-medium ml-1 text-[var(--coffee-light)]">Recibido (Op)</Label>
                                    <div className="relative">
                                        <DollarSign className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--coffee-light)]" />
                                        <Input
                                            type="number"
                                            className="pl-8 bg-[var(--coffee-dark)] border-[var(--coffee-medium)] font-semibold text-[var(--coffee-white)]"
                                            placeholder="0.00"
                                            value={cashReceived}
                                            onChange={(e) => setCashReceived(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="flex gap-3 pt-2">
                                    <Button
                                        variant="outline"
                                        className="px-3 border-[var(--coffee-medium)] text-[var(--coffee-light)] hover:bg-red-900/20 hover:border-red-500/50 hover:text-red-400 transition-colors"
                                        onClick={() => setCart([])}
                                        title="Limpiar Carrito"
                                    >
                                        <Trash2 className="w-5 h-5" />
                                    </Button>
                                    <Button
                                        className="flex-1 text-[var(--coffee-dark)] shadow-lg text-lg font-bold py-6 transition-all active:scale-[0.98] bg-gradient-to-r from-[var(--coffee-accent)] to-[#f59e0b] hover:to-[#d97706]"
                                        onClick={handleCheckout}
                                        disabled={createSaleMutation.isPending || cart.length === 0}
                                    >
                                        {createSaleMutation.isPending ? "Procesando..." : "Cobrar"}
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
}