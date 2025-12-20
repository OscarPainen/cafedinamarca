import React from 'react';
import { Card } from "@/components/ui/card";
import { TrendingUp, TrendingDown } from "lucide-react";
import { motion } from "framer-motion";

export default function StatCard({ title, value, icon: Icon, trend, trendUp, color }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
        >
            <Card className="overflow-hidden border border-[var(--coffee-medium)] shadow-lg hover:shadow-xl transition-shadow duration-300 bg-[var(--coffee-beans)]">
                <div className={`h-2 ${color}`} />
                <div className="p-6">
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <p className="text-sm font-medium text-[var(--coffee-light)] mb-1">{title}</p>
                            <h3 className="text-3xl font-bold text-[var(--coffee-white)]">
                                {value}
                            </h3>
                        </div>
                        <div className={`p-3 rounded-xl ${color} bg-opacity-20`}>
                            <Icon className="w-6 h-6" style={{ color: color.replace('bg-', '') }} />
                        </div>
                    </div>
                    {trend && (
                        <div className="flex items-center gap-1 text-sm">
                            {trendUp ? (
                                <TrendingUp className="w-4 h-4 text-green-600" />
                            ) : (
                                <TrendingDown className="w-4 h-4 text-red-600" />
                            )}
                            <span className={trendUp ? "text-green-600" : "text-red-600"}>
                                {trend}
                            </span>
                            <span className="text-gray-500 ml-1">vs ayer</span>
                        </div>
                    )}
                </div>
            </Card>
        </motion.div>
    );
}