'use client'

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Eye, EyeOff } from "lucide-react";
import { registerClient } from "@/app/auth-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function RegisterPage() {
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    const formData = new FormData(event.currentTarget);

    try {
      const result = (await Promise.race([
        registerClient(formData),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("REGISTER_TIMEOUT")), 15000),
        ),
      ])) as Awaited<ReturnType<typeof registerClient>>;

      if (!result.success) {
        toast.error(result.error || "No se pudo crear la cuenta");
        return;
      }

      toast.success("Cuenta creada. Bienvenido");
      router.push(result.redirectTo || "/b2c");
    } catch {
      toast.error("Error inesperado al crear la cuenta");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-8 bg-background">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground">
            Registro de Cliente
          </h2>
          <p className="mt-2 text-muted-foreground">
            Crea tu cuenta para ver tus cuotas, saldos y simular pagos.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="fullName">Nombre completo</Label>
            <Input id="fullName" name="fullName" className="h-11" required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="cc">Documento (CC)</Label>
            <Input id="cc" name="cc" className="h-11" inputMode="numeric" required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Celular (opcional)</Label>
            <Input id="phone" name="phone" className="h-11" inputMode="tel" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Correo</Label>
            <Input id="email" name="email" type="email" className="h-11" required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Contraseña</Label>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                className="h-11 pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          <Button className="w-full h-11 text-base" type="submit" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Crear cuenta
          </Button>

          <div className="text-sm text-muted-foreground text-center">
            ¿Ya tienes cuenta?{" "}
            <Link href="/login" className="text-primary font-semibold hover:underline">
              Inicia sesión
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

