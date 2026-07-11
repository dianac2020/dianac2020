'use client'

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { createSale } from "@/app/actions";
import { uploadFileToS3 } from "@/lib/upload-to-s3";

type ProductOption = {
  id: string;
  name: string;
  requiresSerial: boolean;
};

type CommerceOption = {
  id: string;
  businessName: string;
};

export function SaleForm({
  role,
  commerceId,
  products,
  commerces,
}: {
  role: string;
  commerceId?: string;
  products: ProductOption[];
  commerces: CommerceOption[];
}) {
  const [loading, setLoading] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const gpsCaptureInFlightRef = useRef(false);
  const gpsLastAttemptAtRef = useRef(0);
  const [gpsLat, setGpsLat] = useState<string>("");
  const [gpsLong, setGpsLong] = useState<string>("");
  const [gpsAccuracy, setGpsAccuracy] = useState<string>("");
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id ?? "");

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId),
    [products, selectedProductId]
  );

  async function uploadEvidence(file: File, folder: string) {
    return uploadFileToS3(file, folder);
  }

  function captureGpsInBackground() {
    if (!("geolocation" in navigator) || gpsCaptureInFlightRef.current || (gpsLat && gpsLong)) {
      return;
    }

    const now = Date.now();
    if (now - gpsLastAttemptAtRef.current < 5000) {
      return;
    }

    gpsCaptureInFlightRef.current = true;
    gpsLastAttemptAtRef.current = now;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLat(String(pos.coords.latitude));
        setGpsLong(String(pos.coords.longitude));
        setGpsAccuracy(String(pos.coords.accuracy));
        gpsCaptureInFlightRef.current = false;
      },
      () => {
        setGpsLat("");
        setGpsLong("");
        setGpsAccuracy("");
        gpsCaptureInFlightRef.current = false;
      },
      { enableHighAccuracy: true, timeout: 4000, maximumAge: 60000 }
    );
  }

  useEffect(() => {
    captureGpsInBackground();
  }, []);

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    formData.set("gpsLat", gpsLat);
    formData.set("gpsLong", gpsLong);
    formData.set("gpsAccuracy", gpsAccuracy);

    const clientPhoto = formData.get("clientPhoto") as File | null;
    const deliveryPhoto = formData.get("deliveryPhoto") as File | null;

    try {
      if (!clientPhoto?.name || !deliveryPhoto?.name) {
        setLoading(false);
        toast.error("Debe cargar evidencia del cliente y de entrega");
        return;
      }

      const maxBytes = 10 * 1024 * 1024;
      if (clientPhoto.size > maxBytes || deliveryPhoto.size > maxBytes) {
        setLoading(false);
        toast.error("Las fotos deben pesar máximo 10MB cada una");
        return;
      }

      const [clientPhotoUpload, deliveryPhotoUpload] = await Promise.all([
        uploadEvidence(clientPhoto, "sales/client"),
        uploadEvidence(deliveryPhoto, "sales/delivery"),
      ]);

      formData.delete("clientPhoto");
      formData.delete("deliveryPhoto");
      formData.set("clientPhotoUrl", clientPhotoUpload.url);
      formData.set("deliveryPhotoUrl", deliveryPhotoUpload.url);

      const result = await createSale(formData);
      setLoading(false);

      if (result.success) {
        formRef.current?.reset();
        setSelectedProductId(products[0]?.id ?? "");
        setGpsLat("");
        setGpsLong("");
        setGpsAccuracy("");
        gpsCaptureInFlightRef.current = false;
        gpsLastAttemptAtRef.current = 0;
        toast.success("Solicitud enviada y disponible para el flujo diario de cartera");
        return;
      }

      toast.error(result.error || "Error al registrar venta");
    } catch {
      setLoading(false);
      toast.error("Error al cargar evidencias");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Nueva solicitud de venta</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          ref={formRef}
          action={handleSubmit}
          className="grid gap-4"
          onFocusCapture={captureGpsInBackground}
          onPointerDownCapture={captureGpsInBackground}
        >
          {role === "ADMIN" && (
            <div className="grid gap-2">
              <Label>Comercio</Label>
              <Select name="commerceId" required defaultValue={commerces[0]?.id}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccione un comercio" />
                </SelectTrigger>
                <SelectContent>
                  {commerces.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.businessName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {role === "COMERCIO" && <input type="hidden" name="commerceId" value={commerceId ?? ""} />}

          <div className="grid gap-2">
            <Label>Producto</Label>
            <Select
              name="productId"
              required
              value={selectedProductId}
              onValueChange={(value) => setSelectedProductId(value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleccione un producto" />
              </SelectTrigger>
              <SelectContent>
                {products.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="clientCc">CC Cliente</Label>
              <Input id="clientCc" name="clientCc" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="clientName">Nombre Cliente</Label>
              <Input id="clientName" name="clientName" required />
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="saleValue">Valor</Label>
              <Input id="saleValue" name="saleValue" inputMode="decimal" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="installments">Cuotas</Label>
              <Input id="installments" name="installments" inputMode="numeric" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="serial">Serial</Label>
              <Input
                id="serial"
                name="serial"
                required={!!selectedProduct?.requiresSerial}
                placeholder={selectedProduct?.requiresSerial ? "Obligatorio" : "Opcional"}
              />
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="clientPhoto">Foto de la cédula</Label>
              <Input id="clientPhoto" name="clientPhoto" type="file" accept="image/*" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="deliveryPhoto">Foto del producto</Label>
              <Input
                id="deliveryPhoto"
                name="deliveryPhoto"
                type="file"
                accept="image/*"
                required
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={loading}>
              {loading ? "Enviando..." : "Enviar solicitud"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
