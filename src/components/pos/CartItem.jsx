import React from 'react';
import { Button } from "@/components/ui/button";
import { Plus, Minus, Trash2 } from "lucide-react";
import { motion } from "framer-motion";

export default function CartItem({ item, onUpdateQuantity, onRemove }) {
    return (
        <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex items-center gap-3 p-3 rounded-xl bg-[var(--coffee-beans)] border border-[var(--coffee-medium)] hover:border-[var(--coffee-accent)] transition-colors"
        >
            <div className="flex-1">
                <h4 className="font-semibold text-[var(--coffee-cream)]">
                    {item.product_name}
                </h4>
                <p className="text-xs text-[var(--coffee-light)]">Cantidad: {item.quantity}</p>
            </div>
            <div className="flex items-center gap-2">
                <Button
                    size="icon"
                    variant="outline"
                    className="h-8 w-8 rounded-full border-[var(--coffee-medium)] hover:bg-[var(--coffee-light)] text-[var(--coffee-cream)]"
                    onClick={() => onUpdateQuantity(item.product_id, item.quantity - 1)}
                >
                    <Minus className="w-3 h-3" />
                </Button>
                <span className="w-8 text-center font-bold text-[var(--coffee-accent)]">
                    {item.quantity}
                </span>
                <Button
                    size="icon"
                    variant="outline"
                    className="h-8 w-8 rounded-full border-[var(--coffee-medium)] hover:bg-[var(--coffee-light)] text-[var(--coffee-cream)]"
                    onClick={() => onUpdateQuantity(item.product_id, item.quantity + 1)}
                >
                    <Plus className="w-3 h-3" />
                </Button>
                <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-red-500 hover:text-red-400 hover:bg-red-900/20"
                    onClick={() => onRemove(item.product_id)}
                >
                    <Trash2 className="w-4 h-4" />
                </Button>
            </div>
        </motion.div>
    );
}