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
        <div className="p-4 md:p-8 min-h-screen" style={{ backgroundColor: 'var(--coffee-dark)' }}>
            <div className="max-w-6xl mx-auto space-y-6">
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-3xl font-bold mb-2 text-[var(--coffee-white)]">
                            Gestión de Personal
                        </h1>
                        <p className="text-[var(--coffee-light)]">Administra garzones y personal de la cafetería</p>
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
                                Agregar Personal
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-md bg-[var(--coffee-beans)] border-[var(--coffee-medium)] text-[var(--coffee-cream)]">
                            <DialogHeader>
                                <DialogTitle className="text-[var(--coffee-white)]">
                                    {editingStaff ? "Editar Personal" : "Nuevo Personal"}
                                </DialogTitle>
                            </DialogHeader>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="space-y-2">
                                    <Label className="text-[var(--coffee-light)]">Nombre Completo</Label>
                                    <Input
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="Ej: Juan Pérez"
                                        required
                                        className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[var(--coffee-light)]">Rol</Label>
                                    <Select
                                        value={formData.role}
                                        onValueChange={(value) => setFormData({ ...formData, role: value })}
                                    >
                                        <SelectTrigger className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="bg-[var(--coffee-beans)] border-[var(--coffee-medium)] text-[var(--coffee-cream)]">
                                            <SelectItem value="Garzón">Garzón</SelectItem>
                                            <SelectItem value="Cajero">Cajero</SelectItem>
                                            <SelectItem value="Encargado">Encargado</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[var(--coffee-light)]">Teléfono (opcional)</Label>
                                    <Input
                                        value={formData.phone}
                                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                        placeholder="+56 9 1234 5678"
                                        className="bg-[var(--coffee-dark)] border-[var(--coffee-medium)] text-[var(--coffee-white)]"
                                    />
                                </div>
                                {editingStaff && (
                                    <div className="flex items-center space-x-2">
                                        <input
                                            type="checkbox"
                                            id="active"
                                            checked={formData.active}
                                            onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                                            className="rounded border-[var(--coffee-medium)] bg-[var(--coffee-dark)]"
                                        />
                                        <Label htmlFor="active" className="cursor-pointer text-[var(--coffee-light)]">
                                            Personal activo
                                        </Label>
                                    </div>
                                )}
                                <Button
                                    type="submit"
                                    className="w-full font-bold text-[var(--coffee-dark)]"
                                    style={{ background: 'linear-gradient(135deg, var(--coffee-accent), #f59e0b)' }}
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
                        <Card className="border border-[var(--coffee-medium)] shadow-lg bg-[var(--coffee-beans)]">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-xl bg-green-900/20">
                                        <UserCheck className="w-6 h-6 text-green-400" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-[var(--coffee-light)]">Personal Activo</p>
                                        <p className="text-2xl font-bold text-[var(--coffee-white)]">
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
                        <Card className="border border-[var(--coffee-medium)] shadow-lg bg-[var(--coffee-beans)]">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-xl bg-gray-900/20">
                                        <UserX className="w-6 h-6 text-gray-400" />
                                    </div>
                                    <div>
                                        <p className="text-sm text-[var(--coffee-light)]">Personal Inactivo</p>
                                        <p className="text-2xl font-bold text-[var(--coffee-light)]">
                                            {inactiveStaff.length}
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
                                    className="p-5 rounded-xl border border-[var(--coffee-medium)] bg-[var(--coffee-dark)] hover:border-[var(--coffee-accent)] hover:shadow-md transition-all"
                                >
                                    <div className="flex items-start justify-between mb-3">
                                        <div className="flex items-center gap-3">
                                            <div className="w-12 h-12 rounded-full flex items-center justify-center bg-[var(--coffee-medium)]">
                                                <UserCircle className="w-7 h-7 text-[var(--coffee-white)]" />
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-lg text-[var(--coffee-cream)]">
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
                                            className="text-[var(--coffee-light)] hover:text-[var(--coffee-accent)] hover:bg-[var(--coffee-medium)]/20"
                                        >
                                            <Pencil className="w-4 h-4" />
                                        </Button>
                                    </div>
                                    {member.phone && (
                                        <p className="text-sm text-[var(--coffee-light)] mb-2">📱 {member.phone}</p>
                                    )}
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="w-full border-red-500/50 text-red-400 hover:bg-red-900/20 hover:text-red-300"
                                        onClick={() => toggleActive(member)}
                                    >
                                        Desactivar
                                    </Button>
                                </motion.div>
                            ))}
                            {activeStaff.length === 0 && (
                                <div className="col-span-2 text-center py-8 text-[var(--coffee-light)]">
                                    No hay personal activo
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {inactiveStaff.length > 0 && (
                    <Card className="border-0 shadow-lg bg-[var(--coffee-beans)]/50 ring-1 ring-[var(--coffee-medium)]">
                        <CardHeader className="border-b border-[var(--coffee-medium)] bg-[var(--coffee-dark)]/30">
                            <CardTitle className="text-[var(--coffee-light)]">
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
                                        className="p-5 rounded-xl border border-[var(--coffee-medium)] bg-[var(--coffee-dark)] opacity-75"
                                    >
                                        <div className="flex items-start justify-between mb-3">
                                            <div className="flex items-center gap-3">
                                                <div className="w-12 h-12 rounded-full bg-[var(--coffee-medium)]/50 flex items-center justify-center">
                                                    <UserCircle className="w-7 h-7 text-[var(--coffee-light)]" />
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-lg text-[var(--coffee-light)]">
                                                        {member.name}
                                                    </h3>
                                                    <Badge className="bg-[var(--coffee-medium)] text-[var(--coffee-cream)] border-[var(--coffee-light)] mt-1">
                                                        {member.role}
                                                    </Badge>
                                                </div>
                                            </div>
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => handleEdit(member)}
                                                className="text-[var(--coffee-light)]"
                                            >
                                                <Pencil className="w-4 h-4" />
                                            </Button>
                                        </div>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            className="w-full border-green-500/50 text-green-400 hover:bg-green-900/20 hover:text-green-300"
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