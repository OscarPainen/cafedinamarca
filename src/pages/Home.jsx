import React from 'react';
import { Link } from 'react-router-dom';
import { Coffee, Store, ShoppingCart, Users, Package } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] space-y-8 text-center">
      <div className="space-y-4">
        <div className="flex justify-center">
          <div className="w-20 h-20 bg-[var(--coffee-dark)] rounded-full flex items-center justify-center text-[var(--cream)]">
            <Coffee className="w-10 h-10" />
          </div>
        </div>
        <h1 className="text-4xl font-bold text-[var(--coffee-accent)]">Bienvenido a Del Reino Coffee</h1>
        <p className="text-xl text-gray-600 max-w-2xl">
          Sistema de gestión integral para punto de venta, inventario y administración de personal.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full max-w-5xl px-4">
        <Card className="hover:shadow-lg transition-shadow border-[var(--coffee-light)]">
          <CardHeader>
            <Store className="w-8 h-8 text-[var(--coffee-medium)] mb-2" />
            <CardTitle>Punto de Venta</CardTitle>
            <CardDescription>Gestiona pedidos y cobros de manera eficiente.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/pos">
              <Button className="w-full">Ir al POS</Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-shadow border-[var(--coffee-light)]">
          <CardHeader>
            <ShoppingCart className="w-8 h-8 text-[var(--coffee-medium)] mb-2" />
            <CardTitle>Dashboard</CardTitle>
            <CardDescription>Visualiza estadísticas y rendimiento del negocio.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/dashboard">
              <Button className="w-full" variant="secondary">Ver Estadísticas</Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-shadow border-[var(--coffee-light)]">
          <CardHeader>
            <Package className="w-8 h-8 text-[var(--coffee-medium)] mb-2" />
            <CardTitle>Inventario</CardTitle>
            <CardDescription>Controla stock e ingredientes en tiempo real.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/inventory">
              <Button className="w-full" variant="outline">Gestionar Inventario</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}