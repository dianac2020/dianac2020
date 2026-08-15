'use client'

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { resolveTicket } from "@/app/actions";
import { Button } from "@/components/ui/button";

export function TicketResolveButton({
  ticketId,
  disabled,
  variant = "outline",
}: {
  ticketId: string;
  disabled?: boolean;
  variant?: "default" | "outline";
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleResolve() {
    setLoading(true);

    try {
      const result = await resolveTicket(ticketId);
      if (!result.success) {
        throw new Error(result.error);
      }

      toast.success("El ticket fue marcado como resuelto");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo actualizar el ticket");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      variant={variant}
      disabled={disabled || loading}
      onClick={handleResolve}
    >
      {loading ? "Actualizando..." : "Marcar Resuelto"}
    </Button>
  );
}
