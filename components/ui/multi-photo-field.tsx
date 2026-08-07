'use client';

import { Camera, FileUp, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const FEATURE_FLAG_NAME = "NEXT_PUBLIC_CAMERA_CAPTURE_ENABLED";

function isCameraOnlyMode(): boolean {
  if (typeof window === "undefined") return false;
  const value = process.env[FEATURE_FLAG_NAME] ?? "";
  return value.trim().toLowerCase() === "true";
}

function buildTimestampFileName(prefix: string, ext = ".jpg"): string {
  const iso = new Date().toISOString().replace(/[:.]/g, "-");
  return `${prefix}-${iso}${ext}`;
}

function areFileArraysEqual(a: File[], b: File[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export type MultiPhotoFieldProps = {
  label: string;
  description?: string;
  helperTextPending?: string;
  helperTextReady?: (count: number) => string;
  filePrefix?: string;
  accept?: string;
  allowFileUpload?: boolean;
  alwaysEnableFileUpload?: boolean;
  multiple?: boolean;
  jpegQuality?: number;
  onChange?: (files: File[]) => void;
};

export function MultiPhotoField({
  label,
  description,
  helperTextPending = "Archivo pendiente por seleccionar.",
  helperTextReady,
  filePrefix = "photo",
  accept = "image/*,.jpg,.jpeg,.png,.pdf",
  allowFileUpload,
  alwaysEnableFileUpload = false,
  multiple = true,
  jpegQuality = 0.85,
  onChange,
}: MultiPhotoFieldProps) {
  const cameraOnly = isCameraOnlyMode();
  const showFileUpload =
    allowFileUpload === false
      ? false
      : alwaysEnableFileUpload
        ? true
        : allowFileUpload === true
          ? true
          : !cameraOnly;

  const [files, setFilesState] = useState<File[]>(() => []);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [streamActive, setStreamActive] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastEmittedRef = useRef<File[] | null>(null);

  function commitNext(next: File[]) {
    setFilesState(next);
    if (onChange) {
      const prev = lastEmittedRef.current;
      if (!prev || !areFileArraysEqual(prev, next)) {
        lastEmittedRef.current = next;
        onChange(next);
      }
    }
  }

  useEffect(() => {
    return () => {
      stopStream();
    };
  }, []);

  async function startCamera() {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast.error("Tu navegador no permite acceder a la cámara. Usa la opción de subir archivo.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      setStreamActive(true);
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current && streamRef.current) {
          videoRef.current.srcObject = streamRef.current;
          void videoRef.current.play();
        }
      }, 50);
    } catch (error) {
      toast.error("No se pudo acceder a la cámara. Revisa permisos o sube el archivo manualmente.");
      console.error(error);
    }
  }

  function stopStream() {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setStreamActive(false);
  }

  function closeCameraDialog() {
    stopStream();
    setCameraOpen(false);
  }

  function capturePhoto() {
    const video = videoRef.current;
    const canvas = canvasRef.current ?? document.createElement("canvas");
    if (!video || !video.videoWidth || !video.videoHeight) {
      toast.error("Cámara aún no lista. Intenta en un momento.");
      return;
    }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      toast.error("No se pudo capturar la foto.");
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          toast.error("No se pudo generar la foto.");
          return;
        }
        const fileName = buildTimestampFileName(filePrefix, ".jpg");
        const photoFile = new File([blob], fileName, { type: "image/jpeg" });
        commitNext(multiple ? [...files, photoFile] : [photoFile]);
        closeCameraDialog();
        toast.success("Fotografía tomada correctamente.");
      },
      "image/jpeg",
      jpegQuality,
    );
  }

  function removeAt(index: number) {
    const next = Array.from(files);
    next.splice(index, 1);
    commitNext(next);
  }

  function handleFilesSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const incoming = Array.from(event.target.files ?? []);
    if (incoming.length === 0) return;
    const merged = multiple ? [...files, ...incoming] : incoming.slice(0, 1);
    commitNext(merged);
    event.target.value = "";
  }

  return (
    <div className="grid gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="grid gap-1">
          <Label className="text-sm font-medium">{label}</Label>
          {description ? (
            <p className="text-xs text-muted-foreground">{description}</p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="default" onClick={startCamera} className="gap-2">
          <Camera className="h-4 w-4" />
          Tomar fotografía
        </Button>
        {showFileUpload ? (
          <>
            <div className="sr-only">
              <Input
                id={`${filePrefix}-input`}
                type="file"
                accept={accept}
                multiple={multiple}
                onChange={handleFilesSelected}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              className="gap-2"
              onClick={() => {
                document.getElementById(`${filePrefix}-input`)?.click();
              }}
            >
              <FileUp className="h-4 w-4" />
              Subir archivo
            </Button>
          </>
        ) : null}
      </div>

      {files.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${index}`}
              className="group relative overflow-hidden rounded-lg border border-border bg-background aspect-square flex items-center justify-center"
            >
              {file.type.startsWith("image/") ? (
                <img
                  src={URL.createObjectURL(file)}
                  alt={`${label} ${index + 1}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center p-2 text-center text-xs text-muted-foreground">
                  <FileUp className="h-6 w-6 mb-1" />
                  <span className="truncate max-w-full">{file.name}</span>
                </div>
              )}
              <Button
                type="button"
                size="icon"
                variant="destructive"
                className="absolute right-1 top-1 h-7 w-7 opacity-80"
                onClick={() => removeAt(index)}
                aria-label={`Eliminar ${label} ${index + 1}`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white">
                {index + 1}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="text-xs text-muted-foreground">
        {files.length === 0
          ? helperTextPending
          : helperTextReady
            ? helperTextReady(files.length)
            : `Archivo${files.length === 1 ? "" : "s"} listo${files.length === 1 ? "" : "s"}: ${files.map((f) => f.name).join(", ")}`}
      </p>

      <Dialog open={cameraOpen} onOpenChange={(next) => !next && closeCameraDialog()}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Tomar fotografía — {label}</DialogTitle>
            <DialogDescription>
              Ajusta la cámara y enfoca bien el documento. Cuando esté listo, presiona Capturar.
            </DialogDescription>
          </DialogHeader>
          <div className="relative rounded-xl border border-border bg-black overflow-hidden">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-auto aspect-video object-cover bg-black"
            />
            <canvas ref={canvasRef} className="hidden" />
            {!streamActive ? (
              <div className="absolute inset-0 flex items-center justify-center text-sm text-white/80 bg-black/40">
                Cargando cámara…
              </div>
            ) : null}
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="absolute right-2 top-2 text-white hover:bg-white/10"
              onClick={closeCameraDialog}
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
          <DialogFooter className="flex-wrap sm:justify-between gap-2">
            <Button type="button" variant="outline" onClick={closeCameraDialog}>
              Cancelar
            </Button>
            <Button type="button" className="gap-2" onClick={capturePhoto} disabled={!streamActive}>
              <Camera className="h-4 w-4" />
              Capturar foto
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
