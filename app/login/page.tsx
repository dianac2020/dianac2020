'use client'

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import Image from "next/image";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get("error");
    if (!error) return;
    toast.error("No se pudo iniciar sesión");
    router.replace("/login");
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    const formData = new FormData(event.currentTarget);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const res = await fetch("/api/auth/login", {
        method: "POST",
        body: formData,
        headers: { "x-mt-json": "1" },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const result = (await res.json()) as
        | { success: true; redirectTo?: string }
        | { success: false; error?: string };

      if (result.success) {
        toast.success("Inicio de sesión exitoso");
        router.push(result.redirectTo || "/overview");
        return;
      }

      toast.error(result.error || "Error al iniciar sesión");
    } catch {
      toast.error("Error inesperado al iniciar sesión");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left Side: Branding/Image */}
      <div className="hidden lg:flex flex-col bg-sidebar text-sidebar-foreground p-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-primary/25 via-sidebar to-sidebar opacity-60" />
        
        {/* Content Group */}
        <div className="flex-1 flex flex-col justify-center items-start z-10 space-y-10 py-8">
          <div className="px-2 py-3 space-y-5">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-24 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-sidebar-accent/70 p-2 shadow-[0_18px_50px_rgba(2,8,23,0.45)]">
                <Image
                  src="/img/Logo_Real.jpeg"
                  alt="Logo Appmototool"
                  width={220}
                  height={120}
                  priority
                  className="h-auto w-full object-contain"
                />
              </div>
              <div className="text-3xl font-bold tracking-tight text-white">Appmototool</div>
            </div>
          </div>
          
          {/* Text */}
          <div className="space-y-6 max-w-xl text-left">
            <h1 className="text-5xl font-bold leading-tight text-white tracking-tight">
              Gestión de <br/>
              <span className="text-primary">Comercios y Ventas</span>
            </h1>
            <p className="text-lg text-sidebar-foreground/85 leading-relaxed">
              Aplicación para la vinculación de comercios, registro de ventas y captura de evidencias con GPS para el flujo de comercialización.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="text-sm text-sidebar-foreground/70 z-10 mt-auto">
          &copy; 2026 Appmototool.
        </div>
      </div>

      {/* Right Side: Login Form */}
      <div className="flex items-center justify-center bg-background px-4 py-6 sm:px-6 sm:py-8">
        <div className="w-full max-w-md space-y-6 sm:space-y-8 md:max-w-lg">
          <div className="pt-6 text-center lg:text-left">
            <h2 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">Bienvenido de nuevo</h2>
            <p className="mt-2 text-muted-foreground">Ingresa tus credenciales para acceder a la plataforma.</p>
          </div>

          <form action="/api/auth/login" method="post" onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="email">Correo Electrónico</Label>
              <Input 
                id="email" 
                name="email" 
                type="email" 
                placeholder="nombre@empresa.com" 
                className="h-11"
                required 
              />
            </div>
            
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Contraseña</Label>
              </div>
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
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>

            <Button className="w-full h-11 text-base" type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Iniciar Sesión
            </Button>

            <div className="hidden text-sm text-muted-foreground text-center">
              ¿Eres cliente?{" "}
              <Link href="/register" className="text-primary font-semibold hover:underline">
                Regístrate aquí
              </Link>
            </div>
          </form>

          <div className="w-full max-w-md rounded-lg border border-border bg-muted/40 px-4 py-4 md:max-w-lg">
            <p className="text-sm font-semibold text-foreground mb-1 uppercase tracking-wide">Credenciales de acceso</p>
            <p className="text-xs text-muted-foreground mb-3">
              Usuarios internos oficiales y accesos simulados del flujo operativo.
            </p>
            
            <div className="grid grid-cols-1 gap-2 text-sm text-foreground">
              <div className="flex flex-col gap-1 md:grid md:grid-cols-[160px_minmax(0,1fr)] md:items-center md:gap-3">
                <span className="shrink-0">Admin:</span>
                <span className="break-all text-xs font-mono rounded border border-border bg-muted px-2 py-0.5 sm:text-sm md:w-auto md:max-w-sm md:justify-self-end md:break-normal md:whitespace-nowrap md:text-[13px] lg:text-sm">
                  diego.direccion@appmototool.com
                </span>
              </div>
              <div className="flex flex-col gap-1 md:grid md:grid-cols-[160px_minmax(0,1fr)] md:items-center md:gap-3">
                <span className="shrink-0">Asesor comercial:</span>
                <span className="break-all text-xs font-mono rounded border border-border bg-muted px-2 py-0.5 sm:text-sm md:w-auto md:max-w-sm md:justify-self-end md:break-normal md:whitespace-nowrap md:text-[13px] lg:text-sm">
                  paola.comercial@appmototool.com
                </span>
              </div>
              <div className="flex flex-col gap-1 md:grid md:grid-cols-[160px_minmax(0,1fr)] md:items-center md:gap-3">
                <span className="shrink-0">Supervisor de Contrato:</span>
                <span className="break-all text-xs font-mono rounded border border-border bg-muted px-2 py-0.5 sm:text-sm md:w-auto md:max-w-sm md:justify-self-end md:break-normal md:whitespace-nowrap md:text-[13px] lg:text-sm">
                  supervisor.contrato@appmototool.com
                </span>
              </div>
              <div className="flex flex-col gap-1 md:grid md:grid-cols-[160px_minmax(0,1fr)] md:items-center md:gap-3">
                <span className="shrink-0">Oficial de cumplimiento:</span>
                <span className="break-all text-xs font-mono rounded border border-border bg-muted px-2 py-0.5 sm:text-sm md:w-auto md:max-w-sm md:justify-self-end md:break-normal md:whitespace-nowrap md:text-[13px] lg:text-sm">
                  andrea.legal@appmototool.com
                </span>
              </div>
              <div className="flex flex-col gap-1 md:grid md:grid-cols-[160px_minmax(0,1fr)] md:items-center md:gap-3">
                <span className="shrink-0">Gestor financiero:</span>
                <span className="break-all text-xs font-mono rounded border border-border bg-muted px-2 py-0.5 sm:text-sm md:w-auto md:max-w-sm md:justify-self-end md:break-normal md:whitespace-nowrap md:text-[13px] lg:text-sm">
                  operaciones.mf@appmototool.com
                </span>
              </div>
              <div className="flex flex-col gap-1 md:grid md:grid-cols-[160px_minmax(0,1fr)] md:items-center md:gap-3">
                <span className="shrink-0">Comercio aliado:</span>
                <span className="break-all text-xs font-mono rounded border border-border bg-muted px-2 py-0.5 sm:text-sm md:w-auto md:max-w-sm md:justify-self-end md:break-normal md:whitespace-nowrap md:text-[13px] lg:text-sm">
                  comercio.prueba@appmototool.com
                </span>
              </div>
            </div>
            <div className="mt-3 rounded-md border border-border bg-background/80 px-3 py-2 text-sm">
              <span className="font-medium text-foreground">Contraseña temporal:</span>{" "}
              <span className="font-mono text-foreground">Appmototool2026!</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

