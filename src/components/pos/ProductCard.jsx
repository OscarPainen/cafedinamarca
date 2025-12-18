import React from 'react';
import { Card } from "@/components/ui/card";
import { Plus } from "lucide-react";
import { motion } from "framer-motion";

export default function ProductCard({ product, onAdd }) {
    return (
        <motion.div
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.2 }}
        >
            <Card
                className="overflow-hidden cursor-pointer border-2 border-transparent hover:border-amber-400 transition-all duration-300 shadow-md hover:shadow-xl"
                onClick={() => onAdd(product)}
            >
                <div className="aspect-square relative overflow-hidden bg-gradient-to-br from-amber-50 to-orange-50">
                    {product.image_url ? (
                        <img
                            src={product.image_url}
                            alt={product.name}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center">
                            <div className="text-6xl opacity-20">☕</div>
                        </div>
                    )}
                    <div className="absolute top-2 right-2 bg-white rounded-full p-2 shadow-lg">
                        <Plus className="w-4 h-4" style={{ color: 'var(--coffee-dark)' }} />
                    </div>
                </div>
                <div className="p-4">
                    <h3 className="font-bold text-lg mb-1" style={{ color: 'var(--coffee-dark)' }}>
                        {product.name}
                    </h3>
                    <p className="text-sm text-gray-500">{product.category}</p>
                </div>
            </Card>
        </motion.div>
    );
}