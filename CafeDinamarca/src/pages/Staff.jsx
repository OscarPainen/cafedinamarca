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
import { Plus, UserCircle, Pencil, UserX, UserCheck } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

export default function Staff() {
    const [showDialog, setShowDialog] = useState(false);
    const [editingStaff, setEditingStaff] = useState(null);
    const [formData, setFormData] = useState({
        name: "",
        role: "Garzón",
        phone: "",
        active: true
    });
    const queryClient = useQueryClient();

    const { data: staff = [], isLoading } = useQuery({
        queryKey: ['staff'],
        queryFn: () => base44.entities.Staff.list('name'),
    });

    const createMutation = useMutation({
        mutationFn: (data) => base44.entities.Staff.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['staff'] });
            setShowDialog(false);
            resetForm();
            toast.success("Personal agregado exitosamente");
        },
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => base44.entities.Staff.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['staff'] });
            setShowDialog(false);
            resetForm();
            toast.success("Personal actualizado exitosamente");
        },
    });

    const resetForm = () => {
        setFormData({
            name: "",
            role: "Garzón",
            phone: "",
            active: true
        });
        setEditingStaff(null);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (editingStaff) {
            updateMutation.mutate({ id: editingStaff.id, data: formData });
        } else {
            createMutation.mutate(formData);
        }
    };

    const handleEdit = (member) => {
        setEditingStaff(member);
        setFormData({
            name: member.name,
            role: member.role,
            phone: member.phone || "",
            active: member.active
        });
        setShowDialog(true);
    };

    const toggleActive = (member) => {
        updateMutation.mutate({
            id: member.id,
            data: { ...member, active: !member.active }
        });
    };

    const activeStaff = staff.filter(s => s.active);
    const inactiveStaff = staff.filter(s => !s.active);

    const roleColors = {
        "Garzón": "bg-blue-100 text-blue-800 border-blue-200",
        "Cajero": "bg-green-100 text-green-800 border-green-200",
        "Encargado": "bg-purple-100 text-purple-800 border-purple-200"
    };

    return (
        <div className="p-4 md:p-8 min-h-screen" style={{ backgroundColor: 'var(--bg-main)' }}>
            <div className="max-w-6xl mx-auto space-y-6">
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--coffee-dark)' }}>
                            Gestión de Personal
                        </h1>
                        <p className="text-gray-600">Administra garzones y personal de la cafetería</p>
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
                                Agregar Personal
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-md">
                            <DialogHeader>
                                <DialogTitle>
                                    {editingStaff ? "Editar Personal" : "Nuevo Personal"}
                                </DialogTitle>
                            </DialogHeader>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="space-y-2">
                                    <Label>Nombre Completo</Label>
                                    <Input
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="Ej: Juan Pérez"
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Rol</Label>
                                    <Select
                                        value={formData.role}
                                        onValueChange={(value) => setFormData({ ...formData, role: value })}
                                    >
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Garzón">Garzón</SelectItem>
                                            <SelectItem value="Cajero">Cajero</SelectItem>
                                            <SelectItem value="Encargado">Encargado</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label>Teléfono (opcional)</Label>
                                    <Input
                                        value={formData.phone}
                                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                        placeholder="+56 9 1234 5678"
                                    />
                                </div>
                                {editingStaff && (
                                    <div className="flex items-center space-x-2">
                                        <input
                                            type="checkbox"
                                            id="active"
                                            checked={formData.active}
                                            onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                                            className="rounded"
                                        />
                                        <Label htmlFor="active" className="cursor-pointer">
                                            Personal activo
                                        </Label>
                                    </div>
                                )}
                                <Button
                                    type="submit"
                                    className="w-full"
                                    style={{ background: 'linear-gradient(135deg, var(--coffee-medium), var(--coffee-dark))' }}
                                    disabled={createMutation.isPending || updateMutation.isPending}
                                >
                                    {editingStaff ? "Actualizar" : "Agregar"}
                                </Button>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                    >
                        <Card className="border-0 shadow-lg">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-xl bg-green-100">
                                        <UserCheck className="w-6 h-6 text-green-600" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-600">Personal Activo</p>
                                        <p className="text-2xl font-bold" style={{ color: 'var(--coffee-dark)' }}>
                                            {activeStaff.length}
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
                                    <div className="p-3 rounded-xl bg-gray-100">
                                        <UserX className="w-6 h-6 text-gray-600" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-600">Personal Inactivo</p>
                                        <p className="text-2xl font-bold text-gray-600">
                                            {inactiveStaff.length}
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
                            Personal Activo
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6">
                        <div className="grid md:grid-cols-2 gap-4">
                            {activeStaff.map((member) => (
                                <motion.div
                                    key={member.id}
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    className="p-5 rounded-xl border-2 border-amber-100 bg-white hover:border-amber-300 hover:shadow-md transition-all"
                                >
                                    <div className="flex items-start justify-between mb-3">
                                        <div className="flex items-center gap-3">
                                            <div className="w-12 h-12 rounded-full flex items-center justify-center"
                                                style={{ backgroundColor: 'var(--coffee-light)' }}>
                                                <UserCircle className="w-7 h-7 text-white" />
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-lg" style={{ color: 'var(--coffee-dark)' }}>
                                                    {member.name}
                                                </h3>
                                                <Badge className={`${roleColors[member.role]} border mt-1`}>
                                                    {member.role}
                                                </Badge>
                                            </div>
                                        </div>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => handleEdit(member)}
                                        >
                                            <Pencil className="w-4 h-4" />
                                        </Button>
                                    </div>
                                    {member.phone && (
                                        <p className="text-sm text-gray-600 mb-2">📱 {member.phone}</p>
                                    )}
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="w-full border-red-300 text-red-600 hover:bg-red-50"
                                        onClick={() => toggleActive(member)}
                                    >
                                        Desactivar
                                    </Button>
                                </motion.div>
                            ))}
                            {activeStaff.length === 0 && (
                                <div className="col-span-2 text-center py-8 text-gray-400">
                                    No hay personal activo
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {inactiveStaff.length > 0 && (
                    <Card className="border-0 shadow-lg">
                        <CardHeader className="border-b border-gray-200 bg-gray-50">
                            <CardTitle className="text-gray-600">
                                Personal Inactivo
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-6">
                            <div className="grid md:grid-cols-2 gap-4">
                                {inactiveStaff.map((member) => (
                                    <motion.div
                                        key={member.id}
                                        initial={{ opacity: 0, scale: 0.95 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        className="p-5 rounded-xl border-2 border-gray-200 bg-gray-50 opacity-75"
                                    >
                                        <div className="flex items-start justify-between mb-3">
                                            <div className="flex items-center gap-3">
                                                <div className="w-12 h-12 rounded-full bg-gray-300 flex items-center justify-center">
                                                    <UserCircle className="w-7 h-7 text-gray-500" />
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-lg text-gray-600">
                                                        {member.name}
                                                    </h3>
                                                    <Badge className="bg-gray-200 text-gray-600 border-gray-300 mt-1">
                                                        {member.role}
                                                    </Badge>
                                                </div>
                                            </div>
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => handleEdit(member)}
                                            >
                                                <Pencil className="w-4 h-4" />
                                            </Button>
                                        </div>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            className="w-full border-green-300 text-green-600 hover:bg-green-50"
                                            onClick={() => toggleActive(member)}
                                        >
                                            Reactivar
                                        </Button>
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