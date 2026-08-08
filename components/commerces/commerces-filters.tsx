"use client";

import { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type FilterOption = {
  value: string;
  label: string;
};

type CommercesFiltersProps = {
  query: string;
  status: string;
  stage: string;
  financialEntity: string;
  dateFrom: string;
  dateTo: string;
  statusOptions: readonly FilterOption[];
  stageOptions: readonly FilterOption[];
  financialEntityOptions: readonly FilterOption[];
  onQueryChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onStageChange: (value: string) => void;
  onFinancialEntityChange: (value: string) => void;
  onDateFromChange: (value: string) => void;
  onDateToChange: (value: string) => void;
  onApply: (event: FormEvent<HTMLFormElement>) => void;
  onClear: () => void;
  onExport?: () => void;
};

export function CommercesFilters({
  query,
  status,
  stage,
  financialEntity,
  dateFrom,
  dateTo,
  statusOptions,
  stageOptions,
  financialEntityOptions,
  onQueryChange,
  onStatusChange,
  onStageChange,
  onFinancialEntityChange,
  onDateFromChange,
  onDateToChange,
  onApply,
  onClear,
  onExport,
}: CommercesFiltersProps) {
  const hasActiveFilters =
    query.trim().length > 0 ||
    status !== "ALL" ||
    stage !== "ALL" ||
    financialEntity !== "ALL" ||
    dateFrom.trim().length > 0 ||
    dateTo.trim().length > 0;

  return (
    <form
      onSubmit={onApply}
      className="grid gap-4 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,auto)] lg:items-end"
    >
      <div className="grid gap-2">
        <label htmlFor="q" className="text-sm font-medium text-foreground">
          Buscar por NIT / Nombre
        </label>
        <Input
          id="q"
          name="q"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Ej. 900123456-7 o Comercializadora"
        />
      </div>

      <div className="grid gap-2">
        <label htmlFor="status" className="text-sm font-medium text-foreground">
          Estado
        </label>
        <select
          id="status"
          name="status"
          value={status}
          onChange={(event) => onStatusChange(event.target.value)}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
        >
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-2">
        <label htmlFor="stage" className="text-sm font-medium text-foreground">
          Etapa
        </label>
        <select
          id="stage"
          name="stage"
          value={stage}
          onChange={(event) => onStageChange(event.target.value)}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
        >
          {stageOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-2">
        <label htmlFor="financialEntity" className="text-sm font-medium text-foreground">
          Entidad Financiera
        </label>
        <select
          id="financialEntity"
          name="financialEntity"
          value={financialEntity}
          onChange={(event) => onFinancialEntityChange(event.target.value)}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
        >
          {financialEntityOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-2">
        <label htmlFor="dateFrom" className="text-sm font-medium text-foreground">
          Fecha Desde
        </label>
        <Input
          id="dateFrom"
          name="dateFrom"
          type="date"
          value={dateFrom}
          onChange={(event) => onDateFromChange(event.target.value)}
        />
      </div>

      <div className="grid gap-2">
        <label htmlFor="dateTo" className="text-sm font-medium text-foreground">
          Fecha Hasta
        </label>
        <Input
          id="dateTo"
          name="dateTo"
          type="date"
          value={dateTo}
          onChange={(event) => onDateToChange(event.target.value)}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit">Aplicar filtros</Button>
        <Button
          type="button"
          variant="outline"
          onClick={onClear}
          disabled={!hasActiveFilters}
        >
          Limpiar filtros
        </Button>
        {onExport ? (
          <Button type="button" variant="outline" onClick={onExport}>
            Exportar a Excel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
