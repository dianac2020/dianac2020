"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { createSale } from "@/app/actions";
import { uploadFileToS3 } from "@/lib/upload-to-s3";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2 } from "lucide-react";

type CommerceOption = {
  id: string;
  businessName: string;
};

export function SaleForm({
  role,
  commerceId,
  commerces,
}: {
  role: string;
  commerceId?: string;
  commerces: CommerceOption[];
}) {
  const [loading, setLoading] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const gpsCaptureInFlightRef = useRef(false);
  const gpsLastAttemptAtRef = useRef(0);
  const [gpsLat, setGpsLat] = useState<string>("");
  const [gpsLong, setGpsLong] = useState<string>("");
  const [gpsAccuracy, setGpsAccuracy] = useState<string>("");
  const [items, setItems] = useState<
    Array<{
      id: string;
      businessLine: string;
      description: string;
      quantity: string;
      unitValue: string;
    }>
  >([
    {
      id: crypto.randomUUID(),
      businessLine: "",
      description: "",
      quantity: "1",
      unitValue: "",
    },
  ]);

  async function uploadEvidence(file: File, folder: string) {
    return uploadFileToS3(file, folder);
  }

  const computedItems = useMemo(
    () =>
      items.map((item) => {
        const quantity = Number(item.quantity);
        const unitValue = Number(item.unitValue);
        const totalValue =
          Number.isFinite(quantity) && quantity > 0 && Number.isFinite(unitValue) && unitValue > 0
            ? quantity * unitValue
            : 0;
        return { ...item, quantityNumber: quantity, unitValueNumber: unitValue, totalValue };
      }),
    [items],
  );

  const saleTotal = useMemo(
    () => computedItems.reduce((sum, item) => sum + item.totalValue, 0),
    [computedItems],
  );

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

      const hasInvalidItems = computedItems.some(
        (item) =>
          !item.businessLine.trim() ||
          !item.description.trim() ||
          !Number.isInteger(item.quantityNumber) ||
          item.quantityNumber <= 0 ||
          !Number.isFinite(item.unitValueNumber) ||
          item.unitValueNumber <= 0,
      );
      if (hasInvalidItems) {
        setLoading(false);
        toast.error("Complete correctamente cada fila del detalle de productos");
        return;
      }

      if (!gpsLat || !gpsLong) {
        setLoading(false);
        toast.error("Debe permitir la captura de geolocalización para la entrega");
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
      formData.set("itemsJson", JSON.stringify(computedItems.map((item) => ({
        businessLine: item.businessLine.trim(),
        description: item.description.trim(),
        quantity: item.quantityNumber,
        unitValue: item.unitValueNumber,
      }))));
      formData.set("saleValue", String(saleTotal));
      formData.set("productId", "");
      formData.set("serial", "");

      const result = await createSale(formData);
      setLoading(false);

      if (result.success) {
        formRef.current?.reset();
        setItems([
          {
            id: crypto.randomUUID(),
            businessLine: "",
            description: "",
            quantity: "1",
            unitValue: "",
          },
        ]);
        setGpsLat("");
        setGpsLong("");
        setGpsAccuracy("");
        gpsCaptureInFlightRef.current = false;
        gpsLastAttemptAtRef.current = 0;
        toast.success("Venta radicada y disponible para control operativo");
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
        <CardTitle>Nueva radicación de venta</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          ref={formRef}
          action={handleSubmit}
          className="grid gap-5"
          onFocusCapture={captureGpsInBackground}
          onPointerDownCapture={captureGpsInBackground}
        >
          {role === "ADMIN" && (
            <div className="grid gap-2">
              <Label htmlFor="commerceId">Comercio</Label>
              <Input id="commerceId" name="commerceId" defaultValue={commerces[0]?.id ?? ""} required />
            </div>
          )}

          {role === "COMERCIO" && <input type="hidden" name="commerceId" value={commerceId ?? ""} />}

          <div className="rounded-2xl border border-border bg-muted/10 p-4">
            <div className="mb-4">
              <h3 className="text-base font-semibold text-foreground">Sección A. Datos del Cliente</h3>
              <p className="text-sm text-muted-foreground">
                Registre la identificación y la llave de conciliación del cliente con Alcanos.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="grid gap-2 md:col-span-1">
                <Label htmlFor="clientCc">Cédula</Label>
                <Input id="clientCc" name="clientCc" required />
              </div>
              <div className="grid gap-2 md:col-span-2">
                <Label htmlFor="clientName">Nombre Completo</Label>
                <Input id="clientName" name="clientName" required />
              </div>
              <div className="grid gap-2 md:col-span-2">
                <Label htmlFor="clientAddress">Dirección</Label>
                <Input id="clientAddress" name="clientAddress" required />
              </div>
              <div className="grid gap-2 md:col-span-1">
                <Label htmlFor="contractAccount">Cuenta Contrato</Label>
                <Input id="contractAccount" name="contractAccount" required />
              </div>
              <div className="grid gap-2 md:col-span-1">
                <Label htmlFor="clientPhone">Teléfono Celular</Label>
                <Input id="clientPhone" name="clientPhone" required />
              </div>
              <div className="grid gap-2 md:col-span-2">
                <Label htmlFor="clientEmail">Correo Electrónico</Label>
                <Input id="clientEmail" name="clientEmail" type="email" required />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-background p-4">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">Sección B. Detalle Dinámico de Productos</h3>
                <p className="text-sm text-muted-foreground">
                  Puede añadir y eliminar filas libremente. El valor total se calcula de forma automática.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setItems((current) => [
                    ...current,
                    {
                      id: crypto.randomUUID(),
                      businessLine: "",
                      description: "",
                      quantity: "1",
                      unitValue: "",
                    },
                  ])
                }
              >
                <Plus className="mr-2 h-4 w-4" />
                Añadir fila
              </Button>
            </div>

            <div className="space-y-3">
              <div className="hidden grid-cols-[2fr_3fr_1fr_1.5fr_1.5fr_auto] items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid">
                <div>Línea de Negocio</div>
                <div className="px-3 text-left">Descripción</div>
                <div className="px-3 text-left">Cantidad</div>
                <div className="px-3 text-left">Valor Unitario</div>
                <div className="px-3 text-left">Valor Total</div>
                <div className="w-10"></div>
              </div>

              {computedItems.map((item) => (
                <div
                  key={item.id}
                  className="grid gap-3 rounded-xl border border-border p-3 md:grid-cols-[2fr_3fr_1fr_1.5fr_1.5fr_auto] md:items-center"
                >
                  <div className="grid gap-2">
                    <Label className="md:hidden">Línea de Negocio</Label>
                    <Input
                      value={item.businessLine}
                      onChange={(event) =>
                        setItems((current) =>
                          current.map((row) =>
                            row.id === item.id ? { ...row, businessLine: event.target.value } : row,
                          ),
                        )
                      }
                      placeholder="Ej. Electrodomésticos"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label className="md:hidden">Descripción</Label>
                    <Input
                      value={item.description}
                      onChange={(event) =>
                        setItems((current) =>
                          current.map((row) =>
                            row.id === item.id ? { ...row, description: event.target.value } : row,
                          ),
                        )
                      }
                      placeholder="Marca, modelo o características"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label className="md:hidden">Cantidad</Label>
                    <Input
                      className="text-center"
                      value={item.quantity}
                      inputMode="numeric"
                      onChange={(event) =>
                        setItems((current) =>
                          current.map((row) =>
                            row.id === item.id ? { ...row, quantity: event.target.value } : row,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label className="md:hidden">Valor Unitario</Label>
                    <Input
                      className="text-right"
                      value={item.unitValue}
                      inputMode="decimal"
                      onChange={(event) =>
                        setItems((current) =>
                          current.map((row) =>
                            row.id === item.id ? { ...row, unitValue: event.target.value } : row,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="flex h-10 items-center rounded-md border border-slate-200 bg-slate-50 px-3 text-right text-sm font-semibold text-slate-700">
                    <span className="ml-auto">
                    {new Intl.NumberFormat("es-CO", {
                      style: "currency",
                      currency: "COP",
                      maximumFractionDigits: 0,
                    }).format(item.totalValue)}
                    </span>
                  </div>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={items.length === 1}
                      onClick={() =>
                        setItems((current) => (current.length === 1 ? current : current.filter((row) => row.id !== item.id)))
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-[240px_minmax(0,1fr)]">
              <div className="rounded-xl border border-border bg-muted/20 p-4">
                <Label htmlFor="installments" className="text-sm font-medium text-foreground">
                  Cuotas Solicitadas
                </Label>
                <Input
                  id="installments"
                  name="installments"
                  inputMode="numeric"
                  required
                  className="mt-3"
                />
                <p className="mt-2 text-xs text-muted-foreground">
                  Defina el plazo de financiación del valor total de la venta.
                </p>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-emerald-800">Total de la Venta (Neto)</p>
                  <p className="text-xs text-emerald-700">
                    Se muestra el valor final a financiar sin desglose de IVA para el comercio aliado.
                  </p>
                </div>
                <div className="text-2xl font-bold text-emerald-900">
                  {new Intl.NumberFormat("es-CO", {
                    style: "currency",
                    currency: "COP",
                    maximumFractionDigits: 0,
                  }).format(saleTotal)}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-muted/10 p-4">
            <div className="mb-4">
              <h3 className="text-base font-semibold text-foreground">Sección C. Soportes Digitales Obligatorios</h3>
              <p className="text-sm text-muted-foreground">
                Cargue el documento de identidad del cliente y el soporte fotográfico de la entrega.
              </p>
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className={
                  gpsLat && gpsLong
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                }
              >
                {gpsLat && gpsLong ? "Geolocalización capturada" : "Geolocalización pendiente"}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {gpsLat && gpsLong
                  ? `Lat ${gpsLat} | Long ${gpsLong}${gpsAccuracy ? ` | Precisión ${gpsAccuracy} m` : ""}`
                  : "Permita la ubicación del navegador para registrar la entrega física."}
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="clientPhoto">Documento de identidad del cliente</Label>
                <Input id="clientPhoto" name="clientPhoto" type="file" accept="image/*,application/pdf" required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="deliveryPhoto">Registro fotográfico de la entrega física</Label>
                <Input id="deliveryPhoto" name="deliveryPhoto" type="file" accept="image/*" required />
              </div>
            </div>
          </div>

          <div className="flex justify-center pt-2">
            <Button
              type="submit"
              disabled={loading}
              size="lg"
              className="min-w-[240px] bg-primary px-8 font-semibold shadow-sm hover:bg-primary/90"
            >
              {loading ? "Radicando..." : "Radicar Venta"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
