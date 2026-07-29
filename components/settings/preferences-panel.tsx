"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const STORAGE_KEYS = {
  notifications: "mt_pref_tramites_alerts",
  language: "mt_pref_language",
};

type LanguageOption = "es" | "en";

export function PreferencesPanel() {
  const { theme, setTheme } = useTheme();
  const [isMounted, setIsMounted] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [language, setLanguage] = useState<LanguageOption>("es");

  useEffect(() => {
    setIsMounted(true);
    try {
      const storedNotifications = window.localStorage.getItem(STORAGE_KEYS.notifications);
      if (storedNotifications === "0") {
        setNotificationsEnabled(false);
      }
      const storedLanguage = window.localStorage.getItem(STORAGE_KEYS.language) as LanguageOption | null;
      if (storedLanguage === "es" || storedLanguage === "en") {
        setLanguage(storedLanguage);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.notifications, notificationsEnabled ? "1" : "0");
    } catch {}
  }, [notificationsEnabled]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.language, language);
      document.documentElement.lang = language;
    } catch {}
  }, [language]);

  if (!isMounted) {
    return null;
  }

  const resolvedTheme = theme === "system" ? "light" : theme;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <Label>Notificaciones Operativas</Label>
            <p className="text-sm text-muted-foreground">
              Recibir alertas de cambios en mis trámites
            </p>
          </div>
          <Switch
            checked={notificationsEnabled}
            onCheckedChange={setNotificationsEnabled}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="language">Idioma de la interfaz</Label>
        <Select value={language} onValueChange={(value) => setLanguage(value as LanguageOption)}>
          <SelectTrigger id="language" className="w-full">
            <SelectValue placeholder="Seleccione el idioma" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="es">Español</SelectItem>
            <SelectItem value="en">Inglés</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>Modo Visual</Label>
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={resolvedTheme === "light" ? "default" : "outline"}
            onClick={() => setTheme("light")}
          >
            Modo Claro
          </Button>
          <Button
            type="button"
            variant={resolvedTheme === "dark" ? "default" : "outline"}
            onClick={() => setTheme("dark")}
          >
            Modo Oscuro
          </Button>
        </div>
      </div>
    </div>
  );
}
