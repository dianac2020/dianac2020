'use client'

import { useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { changeCurrentPassword } from "@/app/auth-actions";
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

function PasswordField({
  name,
  placeholder,
  autoComplete,
}: {
  name: string;
  placeholder: string;
  autoComplete: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        name={name}
        type={visible ? "text" : "password"}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="pr-11"
        required
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
        aria-label={visible ? `Ocultar ${placeholder}` : `Mostrar ${placeholder}`}
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function ChangePasswordDialog() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    const form = event.currentTarget;

    try {
      const formData = new FormData(form);
      const result = await changeCurrentPassword(formData);

      if (!result.success) {
        throw new Error(result.error);
      }

      toast.success("La contraseña se actualizó correctamente");
      setOpen(false);
      form.reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo actualizar la contraseña");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center rounded-md px-3 py-2.5 text-base font-semibold text-sidebar-foreground/95 hover:bg-sidebar-accent hover:text-sidebar-primary transition-colors"
        >
          <KeyRound className="mr-3 h-5 w-5" />
          Actualizar Contraseña
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Actualizar Contraseña</DialogTitle>
          <DialogDescription>
            Ingrese su clave actual y defina una nueva contraseña segura para continuar.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <PasswordField
            name="currentPassword"
            placeholder="Contraseña Actual"
            autoComplete="current-password"
          />
          <PasswordField
            name="newPassword"
            placeholder="Nueva Contraseña"
            autoComplete="new-password"
          />
          <PasswordField
            name="confirmPassword"
            placeholder="Confirmar Nueva Contraseña"
            autoComplete="new-password"
          />

          <DialogFooter>
            <Button type="submit" disabled={loading}>
              {loading ? "Actualizando..." : "Guardar Contraseña"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
