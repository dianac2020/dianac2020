'use client'

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { createCommerce } from "@/app/actions";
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
import { MultiPhotoField } from "@/components/ui/multi-photo-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ADVISOR_RADICATION_DOCUMENTS,
  ADVISOR_OPTIONAL_RADICATION_DOCUMENTS,
  buildAdvisorCommerceUploadFolder,
} from "@/lib/commerce-flow";
import { uploadFileToS3 } from "@/lib/upload-to-s3";
import {
  BANK_CERTIFICATION_ATTACHMENT_TYPE,
  COMMERCE_ACCOUNT_TYPE_OPTIONS,
  COMMERCE_BANK_OPTIONS,
} from "@/lib/commerce-banking";
import { DEFAULT_FINANCIAL_ENTITY, FINANCIAL_ENTITY_OPTIONS } from "@/lib/financial-entities";

type DialogMode = "ADVISOR" | "ADMIN";

type AdvisorCodeOption = {
  code: string;
  label: string;
};

const UNASSIGNED_ADVISOR_CODE_OPTION = "__UNASSIGNED__";

type FormState = {
  advisorCode: string;
  businessName: string;
  nit: string;
  city: string;
  department: string;
  legalRepresentative: string;
  legalRepEmail: string;
  businessLine: string;
  productToSell: string;
  financialEntity: string;
  financialEntityOtherName: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountType: string;
  redescuentoPct: string;
};

const EMPTY_FORM: FormState = {
  advisorCode: "",
  businessName: "",
  nit: "",
  city: "",
  department: "",
  legalRepresentative: "",
  legalRepEmail: "",
  businessLine: "",
  productToSell: "",
  financialEntity: DEFAULT_FINANCIAL_ENTITY,
  financialEntityOtherName: "",
  bankName: "",
  bankAccountNumber: "",
  bankAccountType: "",
  redescuentoPct: "1",
};

export function AdvisorCommerceOnboardingDialog({
  currentUserId,
  currentAdvisorCode,
  mode = "ADVISOR",
  advisorOptions,
  triggerLabel,
}: {
  currentUserId: string;
  currentAdvisorCode?: string | null;
  mode?: DialogMode;
  advisorOptions?: AdvisorCodeOption[];
  triggerLabel?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<FormState>(() => ({
    ...EMPTY_FORM,
    advisorCode: currentAdvisorCode?.trim() ?? "",
  }));
  const [multiFiles, setMultiFiles] = useState<Record<string, File[]>>(() => ({}));
  const [bankCertificationPdfFile, setBankCertificationPdfFile] = useState<File | null>(null);
  const [bankCertificationPhotos, setBankCertificationPhotos] = useState<File[]>([]);
  const isAdvisorMode = mode === "ADVISOR";

  function getSingleFileBackwardCompat(key: string): File | null {
    const list = multiFiles[key];
    if (!list || list.length === 0) return null;
    return list[0] ?? null;
  }

  function isDocumentReady(key: string): boolean {
    const list = multiFiles[key];
    return Boolean(list && list.length > 0);
  }

  const isBankCertificationReady = useMemo(() => {
    const hasPdf = Boolean(bankCertificationPdfFile);
    const hasPhotos = bankCertificationPhotos.length > 0;
    return hasPdf || hasPhotos;
  }, [bankCertificationPdfFile, bankCertificationPhotos]);

  const missingFields = useMemo(() => {
    const missing: string[] = [];
    if (isAdvisorMode && !form.advisorCode.trim()) missing.push("Código de Asesor");
    if (!form.businessName.trim()) missing.push("Razón Social");
    if (!form.nit.trim()) missing.push("NIT / Cédula");
    if (!form.city.trim()) missing.push("Ciudad");
    if (!form.department.trim()) missing.push("Departamento");
    if (!form.legalRepresentative.trim()) missing.push("Nombre del Representante Legal");
    if (!form.legalRepEmail.trim()) missing.push("Correo Electrónico del Representante Legal");
    if (!form.businessLine.trim()) missing.push("Actividad Económica");
    if (!form.productToSell.trim()) missing.push("Producto a Vender");
    if (!form.financialEntity.trim()) missing.push("Entidad Financiera");
    if (form.financialEntity === "OTRO" && !form.financialEntityOtherName.trim()) {
      missing.push("Nombre de la Entidad Financiera");
    }
    if (!form.bankName.trim()) missing.push("Entidad Bancaria");
    if (!form.bankAccountNumber.trim()) missing.push("Número de Cuenta");
    if (!form.bankAccountType.trim()) missing.push("Tipo de Cuenta");
    if (!form.redescuentoPct.trim()) missing.push("Redescuento");
    return missing;
  }, [form, isAdvisorMode]);

  const missingDocuments = useMemo(() => {
    const missing: string[] = ADVISOR_RADICATION_DOCUMENTS.filter(
      (document) => !isDocumentReady(document.key),
    ).map((document) => document.label);
    if (!isBankCertificationReady) {
      missing.push("Certificación bancaria");
    }
    return missing;
  }, [isBankCertificationReady]);

  const canSubmit = missingFields.length === 0 && missingDocuments.length === 0 && !loading;

  function setMultiFilesForKey(key: string, next: File[]) {
    setMultiFiles((current) => ({
      ...current,
      [key]: next,
    }));
  }

  function resetState() {
    setForm({
      ...EMPTY_FORM,
      advisorCode: currentAdvisorCode?.trim() ?? "",
    });
    setMultiFiles({});
    setBankCertificationPdfFile(null);
    setBankCertificationPhotos([]);
    setLoading(false);
  }

  async function uploadManyFilesInFolder(list: File[], folder: string, baseKey: string): Promise<Array<{ key: string; url: string }>> {
    if (list.length === 0) return [];
    const uploads = await Promise.all(
      list.map(async (file, index) => {
        const suffix = list.length > 1 ? `-${String(index + 1).padStart(2, "0")}` : "";
        const key = `${baseKey}${suffix}`;
        const upload = await uploadFileToS3(file, `${folder}/${key}`);
        return { key, url: upload.url };
      }),
    );
    return uploads;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSubmit) {
      const pending = [
        ...missingFields,
        ...missingDocuments,
      ];
      toast.error(`Faltan requisitos obligatorios: ${pending.join(", ")}`);
      return;
    }

    setLoading(true);
    try {
      const advisorCodeForFolder =
        form.advisorCode.trim() || currentAdvisorCode?.trim() || (isAdvisorMode ? "" : "ADMIN");
      const uploadFolder = buildAdvisorCommerceUploadFolder(
        currentUserId,
        advisorCodeForFolder,
        form.nit,
      );

      const legalUploads = (
        await Promise.all(
          ADVISOR_RADICATION_DOCUMENTS.map(async (document) => {
            const list = multiFiles[document.key] ?? [];
            if (list.length === 0) {
              throw new Error(`Falta cargar ${document.label}`);
            }
            return uploadManyFilesInFolder(list, uploadFolder, document.key);
          }),
        )
      ).flat();

      const pdfFile = bankCertificationPdfFile;
      const photos = bankCertificationPhotos;
      if (!pdfFile && photos.length === 0) {
        throw new Error("Falta cargar la certificación bancaria. Súbela en PDF o toma fotografía de ella.");
      }
      if (pdfFile && !pdfFile.name.toLowerCase().endsWith(".pdf")) {
        throw new Error("El archivo de certificación bancaria cargado debe ser formato PDF.");
      }

      let bankCertificationUploads: Array<{ key: string; url: string }> = [];
      if (pdfFile && photos.length === 0) {
        const upload = await uploadFileToS3(pdfFile, `${uploadFolder}/${BANK_CERTIFICATION_ATTACHMENT_TYPE}`);
        bankCertificationUploads = [{ key: BANK_CERTIFICATION_ATTACHMENT_TYPE, url: upload.url }];
      } else if (!pdfFile && photos.length > 0) {
        const photoUploads = await uploadManyFilesInFolder(photos, uploadFolder, BANK_CERTIFICATION_ATTACHMENT_TYPE);
        bankCertificationUploads = photoUploads;
      } else if (pdfFile && photos.length > 0) {
        const pdfUpload = await uploadFileToS3(pdfFile, `${uploadFolder}/${BANK_CERTIFICATION_ATTACHMENT_TYPE}`);
        const photoSuffixed = await uploadManyFilesInFolder(photos, uploadFolder, `${BANK_CERTIFICATION_ATTACHMENT_TYPE}-FOTO`);
        bankCertificationUploads = [pdfUpload, ...photoSuffixed];
      }

      const uploads = [...legalUploads, ...bankCertificationUploads];

      const optionalUploads = (
        await Promise.all(
          ADVISOR_OPTIONAL_RADICATION_DOCUMENTS.map(async (document) => {
            const list = multiFiles[document.key] ?? [];
            if (list.length === 0) {
              return [];
            }
            return uploadManyFilesInFolder(list, uploadFolder, document.key);
          }),
        )
      ).flat();

      const submission = new FormData();
      const redescuentoPctInput = Number.parseFloat(form.redescuentoPct);
      if (!Number.isFinite(redescuentoPctInput)) {
        throw new Error("Seleccione un porcentaje de redescuento válido");
      }
      const redescuentoPctFraction = redescuentoPctInput / 100;
      const normalizedAdvisorCode = form.advisorCode.trim();
      if (normalizedAdvisorCode) {
        submission.set("advisorCode", normalizedAdvisorCode);
      }
      submission.set("nit", form.nit.trim());
      submission.set("businessName", form.businessName.trim());
      submission.set("city", form.city.trim());
      submission.set("department", form.department.trim());
      submission.set("legalRepresentative", form.legalRepresentative.trim());
      submission.set("legalRep", form.legalRepresentative.trim());
      submission.set("legalRepEmail", form.legalRepEmail.trim());
      submission.set("businessLine", form.businessLine.trim());
      const normalizedFinancialEntity =
        form.financialEntity === "OTRO" ? form.financialEntityOtherName.trim() : form.financialEntity.trim();
      submission.set("financialEntity", normalizedFinancialEntity);
      submission.set("redescuentoPct", redescuentoPctFraction.toString());
      submission.set("productToSell", form.productToSell.trim());
      submission.set("bankName", form.bankName.trim());
      submission.set("bankAccountNumber", form.bankAccountNumber.trim());
      submission.set("bankAccountType", form.bankAccountType.trim());

      for (const upload of uploads) {
        submission.set(`${upload.key}_URL`, upload.url);
      }
      for (const upload of optionalUploads) {
        submission.set(`${upload.key}_URL`, upload.url);
      }

      const result = await createCommerce(submission);
      if (!result.success) {
        throw new Error(result.error || "No se pudo radicar el comercio");
      }

      toast.success("Radicacion enviada correctamente");
      setOpen(false);
      resetState();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al enviar la radicacion");
      setLoading(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          resetState();
        }
      }}
    >
      <DialogTrigger asChild>
        <Button className="gap-2 shadow-sm">
          {triggerLabel ?? "➕ Registrar Nuevo Comercio"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Radicación de Nuevo Comercio</DialogTitle>
          <DialogDescription>
            Diligencie los datos del comercio y cargue los soportes obligatorios. La radicación solo se envía cuando
            todos los archivos suben correctamente a S3.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="advisorCode">Código de Asesor</Label>
              {!isAdvisorMode && (advisorOptions?.length ?? 0) > 0 ? (
                <Select
                  value={form.advisorCode}
                  onValueChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      advisorCode: value === UNASSIGNED_ADVISOR_CODE_OPTION ? "" : value,
                    }))
                  }
                >
                  <SelectTrigger id="advisorCode" className="w-full">
                    <SelectValue placeholder="Seleccione un asesor (opcional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={UNASSIGNED_ADVISOR_CODE_OPTION}>Sin asignar</SelectItem>
                    {advisorOptions?.map((option) => (
                      <SelectItem key={option.code} value={option.code}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : null}
              {isAdvisorMode ? (
                <Input
                  id="advisorCode"
                  value={form.advisorCode}
                  onChange={(event) => setForm((current) => ({ ...current, advisorCode: event.target.value }))}
                  placeholder="Ej. PAOLA-001"
                  readOnly={Boolean(currentAdvisorCode)}
                  required
                />
              ) : null}
              {isAdvisorMode && currentAdvisorCode ? (
                <p className="text-xs text-muted-foreground">
                  Código validado para tu sesión. La radicación quedará asociada a este asesor.
                </p>
              ) : isAdvisorMode ? (
                <p className="text-xs text-muted-foreground">
                  Debe coincidir con un código de asesor activo registrado en el directorio comercial.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Seleccione un asesor para asignación inmediata o elija <span className="font-medium">Sin asignar</span>{" "}
                  para radicar el expediente sin asignación inicial.
                </p>
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="nit">NIT / Cédula</Label>
              <Input
                id="nit"
                value={form.nit}
                onChange={(event) => setForm((current) => ({ ...current, nit: event.target.value }))}
                placeholder="900123456-7"
                required
              />
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="businessName">Razón Social</Label>
              <Input
                id="businessName"
                value={form.businessName}
                onChange={(event) => setForm((current) => ({ ...current, businessName: event.target.value }))}
                placeholder="Nombre del comercio"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="city">Ciudad</Label>
              <Input
                id="city"
                value={form.city}
                onChange={(event) => setForm((current) => ({ ...current, city: event.target.value }))}
                placeholder="Ciudad del comercio"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="department">Departamento</Label>
              <Input
                id="department"
                value={form.department}
                onChange={(event) => setForm((current) => ({ ...current, department: event.target.value }))}
                placeholder="Departamento del comercio"
                required
              />
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="legalRepresentative">Nombre del Representante Legal</Label>
              <Input
                id="legalRepresentative"
                value={form.legalRepresentative}
                onChange={(event) =>
                  setForm((current) => ({ ...current, legalRepresentative: event.target.value }))
                }
                placeholder="Nombre completo del representante legal"
                required
              />
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="legalRepEmail">Correo Electrónico del Representante Legal</Label>
              <Input
                id="legalRepEmail"
                type="email"
                value={form.legalRepEmail}
                onChange={(event) => setForm((current) => ({ ...current, legalRepEmail: event.target.value }))}
                placeholder="usuario@dominio.com"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="businessLine">Actividad Económica</Label>
              <Input
                id="businessLine"
                value={form.businessLine}
                onChange={(event) => setForm((current) => ({ ...current, businessLine: event.target.value }))}
                placeholder="Actividad del establecimiento"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="productToSell">Producto a Vender</Label>
              <Input
                id="productToSell"
                value={form.productToSell}
                onChange={(event) => setForm((current) => ({ ...current, productToSell: event.target.value }))}
                placeholder="Televisores, motocicletas, etc."
                required
              />
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="financialEntity">Entidad Financiera</Label>
              <Select
                value={form.financialEntity}
                onValueChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    financialEntity: value,
                    financialEntityOtherName: value === "OTRO" ? current.financialEntityOtherName : "",
                  }))
                }
              >
                <SelectTrigger id="financialEntity" className="w-full">
                  <SelectValue placeholder="Seleccione la entidad financiera" />
                </SelectTrigger>
                <SelectContent>
                  {FINANCIAL_ENTITY_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.financialEntity === "OTRO" ? (
                <div className="grid gap-2">
                  <Label htmlFor="financialEntityOtherName">Nombre de la Entidad Financiera</Label>
                  <Input
                    id="financialEntityOtherName"
                    value={form.financialEntityOtherName}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        financialEntityOtherName: event.target.value,
                      }))
                    }
                    placeholder="Ej. Banco XYZ"
                    required
                  />
                </div>
              ) : null}
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="redescuentoPct">Redescuento</Label>
              <div className="relative">
                <Input
                  id="redescuentoPct"
                  type="number"
                  min={1}
                  max={10}
                  step="any"
                  value={form.redescuentoPct}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      redescuentoPct: event.target.value,
                    }))
                  }
                  className="pr-10"
                  required
                />
                <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
                  %
                </div>
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="bankName">Entidad bancaria</Label>
              <Select
                value={form.bankName}
                onValueChange={(value) => setForm((current) => ({ ...current, bankName: value }))}
              >
                <SelectTrigger id="bankName" className="w-full">
                  <SelectValue placeholder="Seleccione el banco" />
                </SelectTrigger>
                <SelectContent>
                  {COMMERCE_BANK_OPTIONS.map((bank) => (
                    <SelectItem key={bank} value={bank}>
                      {bank}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="bankAccountType">Tipo de cuenta</Label>
              <Select
                value={form.bankAccountType}
                onValueChange={(value) => setForm((current) => ({ ...current, bankAccountType: value }))}
              >
                <SelectTrigger id="bankAccountType" className="w-full">
                  <SelectValue placeholder="Seleccione el tipo de cuenta" />
                </SelectTrigger>
                <SelectContent>
                  {COMMERCE_ACCOUNT_TYPE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="bankAccountNumber">Número de cuenta</Label>
              <Input
                id="bankAccountNumber"
                value={form.bankAccountNumber}
                inputMode="numeric"
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    bankAccountNumber: event.target.value.replace(/[^\d]/g, ""),
                  }))
                }
                placeholder="Solo números"
                required
              />
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/20 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Documentación obligatoria para radicación
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Debe completar los 6 soportes jurídicos y la certificación bancaria antes de habilitar el envío final.
            </p>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {ADVISOR_RADICATION_DOCUMENTS.map((document) => {
                const fileList = multiFiles[document.key] ?? [];
                const isReady = fileList.length > 0;
                return (
                  <div key={document.key} className="grid gap-2 rounded-lg border border-border bg-background p-3">
                    <MultiPhotoField
                      label={document.label}
                      description={`Toma la fotografía de ${document.label}. Permite múltiples páginas.`}
                      filePrefix={document.key.toLowerCase()}
                      accept="image/*,.jpg,.jpeg,.png"
                      allowFileUpload={false}
                      multiple
                      onChange={(next) => setMultiFilesForKey(document.key, next)}
                      helperTextPending={`Falta tomar fotografía de ${document.label}.`}
                      helperTextReady={(count) => `${count} página${count === 1 ? "" : "s"} de ${document.label} lista${count === 1 ? "" : "s"}.`}
                    />
                    <p className="text-xs text-muted-foreground">
                      {isReady
                        ? `Listo: ${fileList.map((f) => f.name).join(", ")}`
                        : `Falta fotografía de ${document.label}.`}
                    </p>
                  </div>
                );
              })}
              <div className="grid gap-2 rounded-lg border border-border bg-background p-3 md:col-span-2">
                <Label>Certificación bancaria (Fotografía o PDF)</Label>
                <div className="grid gap-3">
                  <MultiPhotoField
                    label="Fotografiar certificación"
                    description="Toma 1 o varias fotos de las páginas de la certificación directamente con tu cámara."
                    filePrefix={`${BANK_CERTIFICATION_ATTACHMENT_TYPE.toLowerCase()}-foto`}
                    accept="image/*,.jpg,.jpeg,.png"
                    allowFileUpload={false}
                    multiple
                    onChange={setBankCertificationPhotos}
                    helperTextPending="Fotografía pendiente por tomar."
                    helperTextReady={(count) => `${count} foto${count === 1 ? "" : "s"} de certificación lista${count === 1 ? "" : "s"}.`}
                  />
                  <div className="grid gap-2 border-t border-dashed border-border pt-3">
                    <Label htmlFor={`${BANK_CERTIFICATION_ATTACHMENT_TYPE}-pdf`}>Subir certificación en PDF</Label>
                    <Input
                      id={`${BANK_CERTIFICATION_ATTACHMENT_TYPE}-pdf`}
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={(event) =>
                        setBankCertificationPdfFile(event.target.files?.[0] ?? null)
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      {bankCertificationPdfFile
                        ? `PDF listo: ${bankCertificationPdfFile.name}`
                        : "PDF pendiente por seleccionar (no es obligatorio si ya tomaste fotografía)."}
                    </p>
                    <p className="text-xs text-sky-700 bg-sky-50 border border-sky-200 rounded-md px-3 py-2">
                      Regla: sube el PDF <span className="font-semibold">O</span> toma fotografías.{" "}
                      <span className="font-semibold">Solo necesitas 1 de las 2 opciones</span>, pero
                      puedes adjuntar ambas si lo deseas para mayor trazabilidad.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {ADVISOR_OPTIONAL_RADICATION_DOCUMENTS.length > 0 && (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {ADVISOR_OPTIONAL_RADICATION_DOCUMENTS.map((document) => {
                  const file = getSingleFileBackwardCompat(document.key);
                  const optionalLabel =
                    document.key === "FOTO_FACHADA"
                      ? "Foto de la Fachada del Comercio (Opcional)"
                      : `${document.label} (Opcional)`;

                  if (document.key === "FOTO_FACHADA") {
                    return (
                      <div key={document.key} className="grid gap-2 rounded-lg border border-border bg-background p-3 md:col-span-2">
                        <MultiPhotoField
                          label={optionalLabel}
                          description="Toma la fotografía de la fachada directamente con tu cámara."
                          filePrefix="foto-fachada"
                          accept="image/*,.jpg,.jpeg,.png"
                          allowFileUpload={false}
                          multiple
                          onChange={(photos) => setMultiFilesForKey(document.key, photos)}
                          helperTextPending="Puede adjuntar esta foto si ya cuenta con la fachada del comercio. No es obligatoria."
                          helperTextReady={(count) => `${count} foto${count === 1 ? "" : "s"} de fachada lista${count === 1 ? "" : "s"}.`}
                        />
                        <p className="text-xs text-muted-foreground">
                          {file ? `Archivo principal listo para subir: ${file.name}` : "Usa el botón Tomar fotografía para capturar la fachada en tiempo real."}
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div key={document.key} className="grid gap-2 rounded-lg border border-border bg-background p-3 md:col-span-2">
                      <Label htmlFor={document.key}>{optionalLabel}</Label>
                      <Input
                        id={document.key}
                        type="file"
                        accept="image/*,.jpg,.jpeg,.png,.pdf"
                        onChange={(event) =>
                          setMultiFilesForKey(document.key, event.target.files ? Array.from(event.target.files).slice(0, 1) : [])
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        {file ? `Listo: ${file.name}` : "Puede adjuntar este soporte si lo tiene disponible."}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {!canSubmit && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Complete los campos requeridos y adjunte los 6 documentos jurídicos más la certificación bancaria para habilitar
              {" "}
              el botón <span className="font-semibold">Enviar Radicación</span>.
            </div>
          )}

          <DialogFooter className="gap-2 sm:justify-between">
            <div className="text-sm text-muted-foreground">
              {ADVISOR_RADICATION_DOCUMENTS.length + 1 - missingDocuments.length}/{ADVISOR_RADICATION_DOCUMENTS.length + 1} documentos listos
            </div>
            <Button type="submit" disabled={!canSubmit}>
              {loading ? "Subiendo a S3 y enviando..." : "Enviar Radicación"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
