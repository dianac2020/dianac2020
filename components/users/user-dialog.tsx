'use client'

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, PencilLine } from "lucide-react";
import { toast } from "sonner";
import { createUser, updateInternalUser } from "@/app/actions";
import { INTERNAL_USER_ROLE_OPTIONS, type InternalUserDirectoryItem } from "@/lib/internal-users";

interface UserDialogProps {
  user?: InternalUserDirectoryItem | null;
  onSaved?: () => void;
  triggerClassName?: string;
}

export function UserDialog({ user, onSaved, triggerClassName }: UserDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const isEditMode = Boolean(user);

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    const result = isEditMode ? await updateInternalUser(formData) : await createUser(formData);
    setLoading(false);

    if (result.success) {
      toast.success(isEditMode ? "Usuario actualizado exitosamente" : "Usuario creado exitosamente");
      setOpen(false);
      onSaved?.();
      router.refresh();
    } else {
      toast.error(result.error || (isEditMode ? "Error al actualizar usuario" : "Error al crear usuario"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant={isEditMode ? "outline" : "default"}
          size={isEditMode ? "sm" : "default"}
          className={triggerClassName}
        >
          {isEditMode ? <PencilLine className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
          {isEditMode ? "Editar" : "Nuevo usuario"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{isEditMode ? "Editar usuario interno" : "Crear nuevo usuario"}</DialogTitle>
          <DialogDescription>
            {isEditMode
              ? "Actualice los datos básicos del usuario interno."
              : "Complete los datos para registrar personal interno del sistema."}
          </DialogDescription>
        </DialogHeader>
        <form action={handleSubmit}>
          {isEditMode ? <input type="hidden" name="userId" value={user?.id ?? ""} /> : null}
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="name" className="text-right">
                Nombre
              </Label>
              <Input id="name" name="name" className="col-span-3" defaultValue={user?.name ?? ""} required />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="email" className="text-right">
                Email
              </Label>
              <Input
                id="email"
                name="email"
                type="email"
                className="col-span-3"
                defaultValue={user?.email ?? ""}
                required
              />
            </div>
            {!isEditMode ? (
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="password" className="text-right">
                  Password
                </Label>
                <Input id="password" name="password" type="password" className="col-span-3" required />
              </div>
            ) : null}
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="role" className="text-right">
                Rol
              </Label>
              <div className="col-span-3">
                <Select name="role" required defaultValue={user?.role ?? "ASESOR_COMERCIAL"}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccione un rol" />
                  </SelectTrigger>
                  <SelectContent>
                    {INTERNAL_USER_ROLE_OPTIONS.map((roleOption) => (
                      <SelectItem key={roleOption.value} value={roleOption.value}>
                        {roleOption.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading}>
              {loading ? "Guardando..." : isEditMode ? "Guardar cambios" : "Guardar usuario"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
