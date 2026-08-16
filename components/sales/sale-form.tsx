"use client";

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
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { MultiPhotoField } from "@/components/ui/multi-photo-field";
import { SALE_BUSINESS_LINE_OPTIONS } from "@/lib/sale-business-lines";
import { DEFAULT_FINANCIAL_ENTITY, FINANCIAL_ENTITY_OPTIONS, getFinancialEntityLabel } from "@/lib/financial-entities";
import {
  buildSaleItemSupportInputName,
  buildSaleSupportInputName,
  getGlobalSaleSupportDefinitions,
  getItemSpecificSaleSupportDefinitions,
  getNormalizedSaleBusinessLines,
  getSaleRadicationRule,
  type SaleSupportKey,
  validateSaleItems,
} from "@/lib/sale-radication";


type CommerceOption = {
  id: string;
  businessName: string;
  financialEntity?: string | null;
};

function createEmptyItem(id: string) {
  return {
    id,
    businessLine: "",
    description: "",
    reference: "",
    itemIdentifier: "",
    quantity: "1",
    unitValue: "",
  };
}

const saleCurrencyFormatter = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

export function SaleForm({
  role,
  commerceId,
  commerceFinancialEntity,
  commerces,
}: {
  role: string;
  commerceId?: string;
  commerceFinancialEntity?: string | null;
  commerces: CommerceOption[];
}) {
  const isNonProduction = process.env.NODE_ENV !== "production";
  const isCommerceRole = role === "COMERCIO";
  const [isMounted, setIsMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const gpsCaptureInFlightRef = useRef(false);
  const gpsLastAttemptAtRef = useRef(0);
  const nextItemIdRef = useRef(2);
  const [gpsLat, setGpsLat] = useState<string>("");
  const [gpsLong, setGpsLong] = useState<string>("");
  const [gpsAccuracy, setGpsAccuracy] = useState<string>("");
  const [gpsError, setGpsError] = useState<string>("");
  const [selectedCommerceId, setSelectedCommerceId] = useState<string>(() => {
    if (isCommerceRole) {
      return commerceId?.trim() || commerces[0]?.id?.trim() || "";
    }

    return commerces[0]?.id?.trim() || "";
  });
  const [clientCcState, setClientCcState] = useState("");
  const [clientPhoneState, setClientPhoneState] = useState("");
  const [contractAccountState, setContractAccountState] = useState("");
  const [items, setItems] = useState<
    Array<{
      id: string;
      businessLine: string;
      description: string;
      reference: string;
      itemIdentifier: string;
      quantity: string;
      unitValue: string;
    }>
  >([createEmptyItem("1")]);
  const [multiSupportFiles, setMultiSupportFiles] = useState<Record<string, File[]>>({});
  const supportInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    setIsMounted(true);
  }, []);

  function setMultiSupportFilesForKey(key: string, next: File[]) {
    setMultiSupportFiles((current) => ({
      ...current,
      [key]: next,
    }));
  }

  function getSupportFirstFileOrNull(key: string): File | null {
    const list = multiSupportFiles[key];
    if (!list || list.length === 0) return null;
    return list[0] ?? null;
  }

  async function uploadEvidence(file: File, folder: string) {
    return uploadFileToS3(file, folder);
  }

  async function uploadManyEvidencesInFolder(list: File[], folder: string): Promise<string[]> {
    if (list.length === 0) return [];
    const uploads = await Promise.all(
      list.map((file) => uploadEvidence(file, folder)),
    );
    return uploads.map((u) => u.url);
  }

  function flattenUploadedUrlsToPayloadFormat(urls: string[]): string | string[] | null {
    if (urls.length === 0) return null;
    if (urls.length === 1) return urls[0];
    return urls;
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
        return {
          ...item,
          quantityNumber: quantity,
          unitValueNumber: unitValue,
          totalValue,
        };
      }),
    [items],
  );

  const activeBusinessLines = useMemo(
    () => getNormalizedSaleBusinessLines(items.map((item) => item.businessLine)),
    [items],
  );

  const globalSupportDefinitions = useMemo(
    () => getGlobalSaleSupportDefinitions(activeBusinessLines),
    [activeBusinessLines],
  );

  const itemSupportGroups = useMemo(
    () =>
      computedItems.flatMap((item, index) => {
        const rule = getSaleRadicationRule(item.businessLine);
        if (!rule) {
          return [];
        }

        const definitions = getItemSpecificSaleSupportDefinitions(rule.businessLine);
        if (definitions.length === 0) {
          return [];
        }

        return [
          {
            itemId: item.id,
            itemIndex: index + 1,
            businessLine: rule.businessLine,
            definitions,
          },
        ];
      }),
    [computedItems],
  );

  const requiredSupportInputNames = useMemo(
    () => [
      ...globalSupportDefinitions.map((definition) => buildSaleSupportInputName(definition.key)),
      ...itemSupportGroups.flatMap((group) =>
        group.definitions.map((definition) => buildSaleItemSupportInputName(group.itemId, definition.key)),
      ),
    ],
    [globalSupportDefinitions, itemSupportGroups],
  );

  const itemValidation = useMemo(
    () =>
      validateSaleItems(
        computedItems.map((item) => ({
          businessLine: item.businessLine.trim(),
          description: item.description.trim(),
          reference: item.reference.trim(),
          itemIdentifier: item.itemIdentifier.trim(),
          quantity: item.quantityNumber,
          unitValue: item.unitValueNumber,
        })),
      ),
    [computedItems],
  );

  const saleTotal = useMemo(
    () => computedItems.reduce((sum, item) => sum + item.totalValue, 0),
    [computedItems],
  );

  useEffect(() => {
    const shouldRenderCommerceSelector = !isCommerceRole || commerces.length >= 2;
    if (!shouldRenderCommerceSelector) return;

    if (!commerces.length) {
      if (selectedCommerceId) {
        setSelectedCommerceId("");
      }
      return;
    }

    if (!selectedCommerceId || !commerces.some((commerce) => commerce.id === selectedCommerceId)) {
      setSelectedCommerceId(commerces[0]?.id ?? "");
    }
  }, [commerces, isCommerceRole, selectedCommerceId]);

  const selectedCommerce = useMemo(() => {
    return commerces.find((commerce) => commerce.id === selectedCommerceId) ?? null;
  }, [commerces, isCommerceRole, selectedCommerceId]);

  const shouldRenderCommerceSelector = !isCommerceRole || commerces.length >= 2;
  const resolvedCommerceId = shouldRenderCommerceSelector ? selectedCommerceId : (commerceId?.trim() ?? "");
  const financialEntity =
    (shouldRenderCommerceSelector ? selectedCommerce?.financialEntity?.trim() : null) ??
    (isCommerceRole ? commerceFinancialEntity?.trim() : null) ??
    "";
  const financialEntityLabel = financialEntity.trim() ? getFinancialEntityLabel(financialEntity) : "No especificado";
  const normalizedFinancialEntity = financialEntity.trim().toUpperCase();
  const isDigitalWallet = normalizedFinancialEntity === "NEQUI" || normalizedFinancialEntity === "DAVIPLATA";
  const financialEntityOptions = useMemo(() => {
    const currentValue = financialEntity.trim();
    if (!currentValue) {
      return FINANCIAL_ENTITY_OPTIONS;
    }

    const exists = FINANCIAL_ENTITY_OPTIONS.some((option) => option.value === currentValue);
    if (exists) {
      return FINANCIAL_ENTITY_OPTIONS;
    }

    return [{ value: currentValue, label: getFinancialEntityLabel(currentValue) }, ...FINANCIAL_ENTITY_OPTIONS];
  }, [financialEntity]);

  useEffect(() => {
    if (!isDigitalWallet) {
      return;
    }

    if (contractAccountState.trim()) {
      return;
    }

    const candidate = clientPhoneState.trim() || clientCcState.trim();
    if (candidate) {
      setContractAccountState(candidate);
    }
  }, [clientCcState, clientPhoneState, contractAccountState, isDigitalWallet]);

  const gpsIsRequired = globalSupportDefinitions.some((definition) => definition.requiresGps);
  const hasAllRequiredSupports = requiredSupportInputNames.every((inputName) => {
    const list = multiSupportFiles[inputName];
    return Boolean(list && list.length > 0 && list.every((file) => Boolean(file?.name)));
  });
  const gpsIsMissingAndRequired = gpsIsRequired && !Boolean(gpsLat && gpsLong);
  const isSubmitEnabled =
    requiredSupportInputNames.length > 0 &&
    hasAllRequiredSupports &&
    itemValidation.success &&
    (!gpsIsRequired || Boolean(gpsLat && gpsLong));
  let submitBlockedReason: string | null = null;
  if (requiredSupportInputNames.length === 0) {
    submitBlockedReason = "Seleccione una línea de negocio para habilitar los soportes obligatorios y el botón de radicación.";
  } else if (!itemValidation.success) {
    submitBlockedReason =
      "Revise la Sección B: complete la línea de negocio, descripción, referencia/serial y valores positivos en cantidad y valor unitario por cada ítem.";
  } else if (!hasAllRequiredSupports) {
    submitBlockedReason =
      "Faltan fotografías obligatorias en la Sección C: todos los soportes globales y por producto deben tener al menos 1 foto.";
  } else if (gpsIsMissingAndRequired) {
    submitBlockedReason = isNonProduction
      ? "Falta la geolocalización obligatoria para foto de entrega. En local: si el GPS real falló, se aplicarán coordenadas de prueba automáticas en segundos; si no, usa 'Usar coordenadas de prueba local' arriba en la sección de soportes."
      : "Falta la geolocalización obligatoria para la foto de entrega del producto. Verifique permisos de ubicación del navegador y presione 'Reintentar geolocalización'.";
  } else {
    submitBlockedReason =
      "Complete la línea de negocio, el detalle dinámico, los soportes obligatorios y la geolocalización cuando aplique.";
  }

  function captureGpsInBackground() {
    if (gpsCaptureInFlightRef.current || (gpsLat && gpsLong)) {
      return;
    }

    if (!("geolocation" in navigator)) {
      setGpsError("Este navegador no soporta geolocalización.");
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
        setGpsError("");
        gpsCaptureInFlightRef.current = false;
      },
      (error) => {
        const baseMessage = error.message || "No fue posible capturar la geolocalización en este navegador.";
        gpsCaptureInFlightRef.current = false;

        // 🔒 FALLBACK AUTOMÁTICO SÓLO EN LOCAL (isNonProduction guard — 0 impacto producción)
        // Misma variable del botón manual existente (línea ~912). En producción esta rama NUNCA se ejecuta.
        if (isNonProduction) {
          const localLat = "4.710989";
          const localLon = "-74.072092";
          const localAccuracy = "15";
          setGpsLat(localLat);
          setGpsLong(localLon);
          setGpsAccuracy(localAccuracy);
          setGpsError(
            `Modo local: GPS bloqueado por el navegador. Se aplicaron coordenadas de prueba automáticas (Bogotá) para habilitar la radicación. Error original: ${baseMessage}`,
          );
          toast.info("📡 Geolocalización: usadas coordenadas de prueba (modo local)", {
            description:
              "GPS real bloqueado en localhost. En producción (https) siempre se captura ubicación real. Puedes dar clic en 'Reintentar geolocalización' si prefieres datos reales.",
            duration: 6000,
          });
          return;
        }

        // Flujo normal PRODUCCIÓN: error se muestra sin relleno
        setGpsLat("");
        setGpsLong("");
        setGpsAccuracy("");
        setGpsError(baseMessage);
      },
      { enableHighAccuracy: true, timeout: 4000, maximumAge: 60000 }
    );
  }

  function setLocalTestCoordinates() {
    if (!isNonProduction) {
      return;
    }

    setGpsLat("4.710989");
    setGpsLong("-74.072092");
    setGpsAccuracy("15");
    setGpsError("Modo local: se aplicaron coordenadas de prueba para validar la radicación.");
  }

  useEffect(() => {
    captureGpsInBackground();
  }, []);

  useEffect(() => {
    setMultiSupportFiles((current) => {
      const nextEntries = Object.entries(current).filter(([key]) =>
        requiredSupportInputNames.includes(key),
      );

      if (nextEntries.length === Object.keys(current).length) {
        return current;
      }

      for (const key of Object.keys(current)) {
        if (!requiredSupportInputNames.includes(key)) {
          const input = supportInputRefs.current[key];
          if (input) {
            input.value = "";
          }
        }
      }

      return Object.fromEntries(nextEntries) as Record<string, File[]>;
    });
  }, [requiredSupportInputNames]);

  function updateItemField(
    itemId: string,
    field: "description" | "reference" | "itemIdentifier" | "quantity" | "unitValue",
    value: string,
  ) {
    setItems((current) =>
      current.map((row) => (row.id === itemId ? { ...row, [field]: value } : row)),
    );
  }

  function updateItemBusinessLine(itemId: string, businessLine: string) {
    setItems((current) =>
      current.map((row) =>
        row.id === itemId
          ? {
              ...row,
              businessLine,
              reference: "",
              itemIdentifier: "",
            }
          : row,
      ),
    );
  }

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    formData.set("gpsLat", gpsLat);
    formData.set("gpsLong", gpsLong);
    formData.set("gpsAccuracy", gpsAccuracy);

    const clientCity = (formData.get("clientCity") as string | null)?.trim();
    const clientDepartment = (formData.get("clientDepartment") as string | null)?.trim();

    try {
      if (!resolvedCommerceId) {
        setLoading(false);
        toast.error("Debe seleccionar un comercio para continuar");
        return;
      }

      if (!clientCity || !clientDepartment) {
        setLoading(false);
        toast.error("Debe completar Ciudad y Departamento del cliente");
        return;
      }

      if (!itemValidation.success) {
        setLoading(false);
        toast.error(itemValidation.error);
        return;
      }

      if (requiredSupportInputNames.length === 0) {
        setLoading(false);
        toast.error("Seleccione una línea de negocio válida para habilitar los soportes");
        return;
      }

      const globalSupportFilesToUpload = globalSupportDefinitions.map((definition) => {
        const inputName = buildSaleSupportInputName(definition.key);
        const list = multiSupportFiles[inputName] ?? [];
        return { definition, files: list, inputName, label: definition.label };
      });

      const itemSupportFilesToUpload = itemSupportGroups.flatMap((group) =>
        group.definitions.map((definition) => {
          const inputName = buildSaleItemSupportInputName(group.itemId, definition.key);
          const list = multiSupportFiles[inputName] ?? [];
          return {
            definition,
            files: list,
            inputName,
            itemIndex: group.itemIndex - 1,
            label: `${definition.label} ${group.itemIndex} (${group.businessLine})`,
          };
        }),
      );

      const supportFilesToUpload = [...globalSupportFilesToUpload, ...itemSupportFilesToUpload];

      const missingSupport = supportFilesToUpload.find(({ files }) => files.length === 0);
      if (missingSupport) {
        setLoading(false);
        toast.error(`Debe cargar ${missingSupport.label.toLowerCase()}`);
        return;
      }

      const maxBytes = 10 * 1024 * 1024;
      const oversizedSupport = supportFilesToUpload.find(({ files }) =>
        files.some((file) => (file?.size ?? 0) > maxBytes),
      );
      if (oversizedSupport) {
        setLoading(false);
        toast.error("Cada soporte debe pesar máximo 10MB");
        return;
      }

      if (gpsIsRequired && (!gpsLat || !gpsLong)) {
        setLoading(false);
        toast.error("Debe permitir la captura de geolocalización para la entrega");
        return;
      }

      const uploadedSupportsWithUrls = await Promise.all(
        supportFilesToUpload.map(async ({ definition, files, inputName }) => ({
          key: definition.key,
          inputName,
          itemIndex:
            inputName.startsWith("support_item_")
              ? itemSupportFilesToUpload.find((candidate) => candidate.inputName === inputName)?.itemIndex
              : undefined,
          urls: await uploadManyEvidencesInFolder(files, definition.folder),
        })),
      );

      for (const supportFile of supportFilesToUpload) {
        formData.delete(supportFile.inputName);
      }

      const globalSupportPayload: Partial<Record<SaleSupportKey, string | string[] | null>> = Object.fromEntries(
        uploadedSupportsWithUrls
          .filter(({ inputName }) => inputName.startsWith("support_") && !inputName.startsWith("support_item_"))
          .map(({ key, urls }) => [key, flattenUploadedUrlsToPayloadFormat(urls)]),
      );

      const itemSupportPayloadMap = new Map<number, Partial<Record<SaleSupportKey, string | string[] | null>>>();
      for (const uploadedSupport of uploadedSupportsWithUrls) {
        if (typeof uploadedSupport.itemIndex !== "number") continue;

        const currentItemSupports = itemSupportPayloadMap.get(uploadedSupport.itemIndex) ?? {};
        currentItemSupports[uploadedSupport.key] = flattenUploadedUrlsToPayloadFormat(uploadedSupport.urls);
        itemSupportPayloadMap.set(uploadedSupport.itemIndex, currentItemSupports);
      }

      formData.set(
        "supportDocumentsJson",
        JSON.stringify({
          global: globalSupportPayload,
          items: Array.from(itemSupportPayloadMap.entries()).map(([itemIndex, supportUrls]) => ({
            itemIndex,
            supportUrls,
          })),
        }),
      );
      formData.set(
        "itemsJson",
        JSON.stringify(
          itemValidation.items.map((item) => ({
            businessLine: item.businessLine,
            description: item.description,
            reference: item.reference,
            itemIdentifier: item.itemIdentifier,
            itemIdentifierLabel: item.itemIdentifierLabel,
            quantity: item.quantity,
            unitValue: item.unitValue,
          })),
        ),
      );
      formData.set("saleValue", String(saleTotal));
      formData.set("productId", "");
      formData.set("serial", "");

      const result = await createSale(formData);
      setLoading(false);

      if (result.success) {
        formRef.current?.reset();
        nextItemIdRef.current = 2;
        setItems([createEmptyItem("1")]);
        setMultiSupportFiles({});
        for (const input of Object.values(supportInputRefs.current)) {
          if (input) {
            input.value = "";
          }
        }
        setGpsLat("");
        setGpsLong("");
        setGpsAccuracy("");
        setGpsError("");
        gpsCaptureInFlightRef.current = false;
        gpsLastAttemptAtRef.current = 0;
        toast.success(
          result.operationCode
            ? `Venta radicada con ID ${result.operationCode} y disponible para control operativo`
            : "Venta radicada y disponible para control operativo",
        );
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
          {shouldRenderCommerceSelector ? (
            <div className="grid gap-2 md:max-w-md">
              <Label htmlFor="commerceSelect">{isCommerceRole ? "Seleccionar Comercializadora" : "Seleccionar Comercio"}</Label>
              {isMounted ? (
                <Select value={selectedCommerceId} onValueChange={setSelectedCommerceId} disabled={loading}>
                  <SelectTrigger id="commerceSelect" className="w-full">
                    <SelectValue
                      placeholder={isCommerceRole ? "Seleccione una comercializadora" : "Seleccione un comercio"}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {commerces.map((commerce) => (
                      <SelectItem key={commerce.id} value={commerce.id}>
                        {commerce.businessName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  id="commerceSelect"
                  disabled
                  defaultValue={selectedCommerce?.businessName?.trim() ?? ""}
                  placeholder="Cargando..."
                />
              )}
            </div>
          ) : null}

          <input type="hidden" name="commerceId" value={resolvedCommerceId} />
          <input type="hidden" name="financialEntity" value={financialEntity} />

          <div className="rounded-2xl border border-border bg-background p-4">
            <div className="mb-4">
              <h3 className="text-base font-semibold text-foreground">Entidad Financiera</h3>
              <p className="text-sm text-muted-foreground">
                La radicación quedará asociada a <span className="font-medium">{financialEntityLabel}</span>.
                {" "}
                {isDigitalWallet ? "Para billeteras digitales, la Cuenta Contrato puede usar el teléfono o la cédula del cliente." : null}
              </p>
            </div>
            <div className="grid gap-2 md:max-w-md">
              <Label htmlFor="financialEntitySelect">Entidad Financiera</Label>
              {isMounted ? (
                <Select value={financialEntity} disabled>
                  <SelectTrigger id="financialEntitySelect" className="w-full">
                    <SelectValue placeholder="Seleccione la entidad financiera" />
                  </SelectTrigger>
                  <SelectContent>
                    {financialEntityOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input id="financialEntitySelect" disabled defaultValue={financialEntityLabel} />
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-muted/10 p-4">
            <div className="mb-4">
              <h3 className="text-base font-semibold text-foreground">Sección A. Datos del Cliente</h3>
              <p className="text-sm text-muted-foreground">
                Registre la identificación y los datos de contacto del cliente para la transacción.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="grid gap-2 md:col-span-1">
                <Label htmlFor="clientCc">Cédula</Label>
                <Input
                  id="clientCc"
                  name="clientCc"
                  value={clientCcState}
                  onChange={(event) => setClientCcState(event.target.value)}
                  required
                />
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
                <Label htmlFor="clientCity">Ciudad</Label>
                <Input id="clientCity" name="clientCity" required />
              </div>
              <div className="grid gap-2 md:col-span-1">
                <Label htmlFor="clientDepartment">Departamento</Label>
                <Input id="clientDepartment" name="clientDepartment" required />
              </div>
              <div className="grid gap-2 md:col-span-1">
                <Label htmlFor="contractAccount">
                  {isDigitalWallet ? "Número de Celular / Cédula (Billetera Digital)" : "Cuenta Contrato / Número de Contrato"}
                </Label>
                <Input
                  id="contractAccount"
                  name="contractAccount"
                  value={contractAccountState}
                  onChange={(event) => setContractAccountState(event.target.value)}
                  placeholder={isDigitalWallet ? "Número de Celular o Cédula (Billetera Digital)" : undefined}
                  required
                />
              </div>
              <div className="grid gap-2 md:col-span-1">
                <Label htmlFor="clientPhone">Teléfono Celular</Label>
                <Input
                  id="clientPhone"
                  name="clientPhone"
                  value={clientPhoneState}
                  onChange={(event) => setClientPhoneState(event.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2 md:col-span-1">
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
                  setItems((current) => [...current, createEmptyItem(String(nextItemIdRef.current++))])
                }
              >
                <Plus className="mr-2 h-4 w-4" />
                Añadir fila
              </Button>
            </div>

            <div className="space-y-3">
              {computedItems.map((item) => (
                <div key={item.id} className="rounded-xl border border-border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="grid min-w-[260px] flex-1 gap-2">
                      <Label>Línea de Negocio</Label>
                      <Select value={item.businessLine} onValueChange={(value) => updateItemBusinessLine(item.id, value)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccione la línea" />
                        </SelectTrigger>
                        <SelectContent>
                          {SALE_BUSINESS_LINE_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.businessLine ? <Badge variant="outline">{item.businessLine}</Badge> : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={items.length === 1}
                        onClick={() =>
                          setItems((current) =>
                            current.length === 1 ? current : current.filter((row) => row.id !== item.id),
                          )
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    <div className="grid gap-2 md:col-span-2 xl:col-span-1">
                      <Label>Descripción</Label>
                      <Input
                        value={item.description}
                        onChange={(event) => updateItemField(item.id, "description", event.target.value)}
                        placeholder="Describa el producto, equipo o material"
                      />
                    </div>

                    {getSaleRadicationRule(item.businessLine)?.requiresReference ? (
                      <div className="grid gap-2">
                        <Label>Referencia</Label>
                        <Input
                          value={item.reference}
                          onChange={(event) => updateItemField(item.id, "reference", event.target.value)}
                          placeholder="Referencia del producto"
                        />
                      </div>
                    ) : null}

                    {getSaleRadicationRule(item.businessLine)?.identifierLabel ? (
                      <div className="grid gap-2">
                        <Label>{getSaleRadicationRule(item.businessLine)?.identifierLabel}</Label>
                        <Input
                          value={item.itemIdentifier}
                          onChange={(event) => updateItemField(item.id, "itemIdentifier", event.target.value)}
                          placeholder={getSaleRadicationRule(item.businessLine)?.identifierLabel || ""}
                        />
                      </div>
                    ) : null}

                    <div className="grid gap-2">
                      <Label>Cantidad</Label>
                      <Input
                        className="text-center"
                        value={item.quantity}
                        inputMode="numeric"
                        onChange={(event) => updateItemField(item.id, "quantity", event.target.value)}
                      />
                    </div>

                    <div className="grid gap-2">
                      <Label>Valor Unitario</Label>
                      <Input
                        className="text-right"
                        value={item.unitValue}
                        inputMode="decimal"
                        onChange={(event) => updateItemField(item.id, "unitValue", event.target.value)}
                      />
                    </div>

                    <div className="grid gap-2">
                      <Label>Valor Total</Label>
                      <div className="flex h-10 items-center rounded-md border border-slate-200 bg-slate-50 px-3 text-right text-sm font-semibold text-slate-700">
                        <span className="ml-auto">{saleCurrencyFormatter.format(item.totalValue)}</span>
                      </div>
                    </div>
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
                Los soportes se acumulan automáticamente con base en todas las líneas de negocio activas en la Sección B.
              </p>
            </div>

            {activeBusinessLines.length > 0 ? (
              <div className="mb-4 rounded-xl border border-border bg-background p-3">
                <p className="text-xs font-medium text-foreground">
                  Líneas detectadas: {activeBusinessLines.join(", ")}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Se mostrarán {globalSupportDefinitions.length} soportes globales y{" "}
                  {itemSupportGroups.reduce((sum, group) => sum + group.definitions.length, 0)} soportes por producto activo.
                </p>
              </div>
            ) : null}

            {gpsIsRequired ? (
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
            ) : null}

            {gpsIsRequired && (gpsError || isNonProduction) && (
              <div className="mb-4 rounded-xl border border-border bg-background p-3">
                {gpsError ? (
                  <p className="text-xs text-amber-700">{gpsError}</p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Si la captura automática falla en local, puede reintentar o usar coordenadas de prueba.
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={captureGpsInBackground}>
                    Reintentar geolocalización
                  </Button>
                  {isNonProduction && (
                    <Button type="button" variant="secondary" size="sm" onClick={setLocalTestCoordinates}>
                      Usar coordenadas de prueba local
                    </Button>
                  )}
                </div>
              </div>
            )}

            {requiredSupportInputNames.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-background p-4 text-sm text-muted-foreground">
                Seleccione una línea de negocio en la Sección B para habilitar los soportes obligatorios.
              </div>
            ) : (
              <div className="space-y-5">
                {globalSupportDefinitions.length > 0 ? (
                  <div className="space-y-3">
                    <p className="text-sm font-medium text-foreground">Soportes globales del cliente y la transacción</p>
                    <div className="grid gap-4 md:grid-cols-2">
                      {globalSupportDefinitions.map((definition) => {
                        const inputName = buildSaleSupportInputName(definition.key);
                        const filePrefix = definition.folder.replace(/[^a-zA-Z0-9]/g, "-");

                        return (
                          <div key={definition.key} className="grid gap-2">
                            <MultiPhotoField
                              label={definition.label}
                              description={`Toma la fotografía de ${definition.label.toLowerCase()} directamente con tu cámara. Permite múltiples páginas.`}
                              filePrefix={filePrefix}
                              allowFileUpload={false}
                              multiple
                              onChange={(next) => setMultiSupportFilesForKey(inputName, next)}
                              helperTextPending={`Falta tomar fotografía de ${definition.label.toLowerCase()}.`}
                              helperTextReady={(count) =>
                                count === 1
                                  ? `1 foto de ${definition.label.toLowerCase()} lista.`
                                  : `${count} fotos de ${definition.label.toLowerCase()} listas.`
                              }
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {itemSupportGroups.length > 0 ? (
                  <div className="space-y-3">
                    <p className="text-sm font-medium text-foreground">Soportes por producto o mercancía</p>
                    <div className="grid gap-4 md:grid-cols-2">
                      {itemSupportGroups.flatMap((group) =>
                        group.definitions.map((definition) => {
                          const inputName = buildSaleItemSupportInputName(group.itemId, definition.key);
                          const label = `${definition.label} ${group.itemIndex} (${group.businessLine})`;
                          const filePrefix = definition.folder.replace(/[^a-zA-Z0-9]/g, "-");

                          return (
                            <div key={inputName} className="grid gap-2">
                              <MultiPhotoField
                                label={label}
                                description={`Toma la fotografía directamente con tu cámara. Permite múltiples páginas.`}
                                filePrefix={filePrefix}
                                allowFileUpload={false}
                                multiple
                                onChange={(next) => setMultiSupportFilesForKey(inputName, next)}
                                helperTextPending={`Falta tomar fotografía de ${definition.label.toLowerCase()} del ítem ${group.itemIndex}.`}
                                helperTextReady={(count) =>
                                  count === 1
                                    ? `1 foto lista de ${definition.label.toLowerCase()} (ítem ${group.itemIndex}).`
                                    : `${count} fotos listas de ${definition.label.toLowerCase()} (ítem ${group.itemIndex}).`
                                }
                              />
                            </div>
                          );
                        }),
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>

          <div className="flex justify-center pt-2">
            <div className="grid justify-items-center gap-2">
              <Button
                type="submit"
                disabled={loading || !isSubmitEnabled}
                size="lg"
                className="min-w-[240px] bg-primary px-8 font-semibold shadow-sm hover:bg-primary/90"
              >
                {loading ? (
                  <span className="inline-flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Radicando...
                  </span>
                ) : (
                  "Radicar Venta"
                )}
              </Button>
              {!isSubmitEnabled ? (
                <p className="max-w-xl text-center text-xs text-muted-foreground">
                  {submitBlockedReason}
                </p>
              ) : null}
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
