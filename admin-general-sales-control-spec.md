# Especificación UX/UI y Negocio

## Pantalla
**Control de Ventas - Admin General**  
Módulo: **Comercio Aliado**  
Entorno objetivo inicial: **Local**

## 1. Objetivo de negocio

Permitir al **Administrador General** supervisar en tiempo real las ventas radicadas por los comercios aliados, identificar alertas operativas, auditar soportes y trazabilidad, habilitar acciones de corrección sobre el flujo y exportar información consolidada para seguimiento gerencial y auditoría.

Esta vista **no** está orientada a liquidación financiera ni a edición de cálculos monetarios.

## 2. Usuario y alcance

### Perfil principal
- Rol: `ADMIN`
- Modo ampliado: `ADMIN` con permiso `superuserSalesControl = true`

### Lo que sí puede hacer
- Consultar ventas globales de todos los comercios.
- Filtrar por comercio, línea, estado y fechas.
- Abrir ficha detallada de venta.
- Consultar soportes y trazabilidad histórica.
- Exportar reporte general.
- Forzar cambio de estado o desbloquear un registro, si tiene permiso de superusuario.

### Lo que no debe hacer
- Editar valores netos, descuentos, IVA o dispersión.
- Ejecutar cálculos financieros.
- Reemplazar el flujo normal de conciliación financiera.

## 3. Propuesta de ubicación funcional

### Ruta sugerida
- Reutilizar la ruta actual [`/sales`](file:///c:/Users/ingen/Desktop/Proyectos/appmototool-prod-2/app/(dashboard)/sales/page.tsx) para el rol `ADMIN`.

### Ajuste recomendado
- Separar la vista administrativa actual del enfoque financiero.
- Crear una variante específica, por ejemplo:
  - `AdminGeneralSalesControl`
  - `getAdminGeneralSalesControlData`

Esto evita mezclar supervisión operativa con liquidación.

## 4. Estructura general de la pantalla

```text
+----------------------------------------------------------------------------------+
| Header / breadcrumb / título                                                     |
| "Control de Ventas - Admin General"                                              |
| Subtítulo: Monitoreo operativo, auditoría y reportería global                    |
+----------------------------------------------------------------------------------+
| KPI 1 | KPI 2 | KPI 3                                      [Exportar Excel/CSV] |
+----------------------------------------------------------------------------------+
| Filtros: Comercio | Línea | Estado | Fecha desde | Fecha hasta | Limpiar        |
+----------------------------------------------------------------------------------+
| Tabla de Monitoreo General                                                       |
| ID | Comercio | Cliente | Fecha Radicación | Valor Total | Línea | Estado | ... |
|                                                                              ... |
+----------------------------------------------------------------------------------+
| Paginación / total resultados / rango visible                                     |
+----------------------------------------------------------------------------------+
| Drawer o panel lateral de Ficha de Venta (al hacer clic en "Ver Ficha")          |
| 1. Datos de contacto                                                              |
| 2. Trazabilidad / log de estados                                                  |
| 3. Soportes                                                                       |
| 4. Acciones de superusuario                                                       |
+----------------------------------------------------------------------------------+
```

## 5. Especificación de interfaz

## A. Zona superior: filtros y KPI globales

### A.1 Encabezado
- Título: `Control de Ventas - Admin General`
- Subtítulo:
  `Supervise la operación comercial radicada por los aliados, detecte alertas y consulte la trazabilidad completa de cada venta.`

### A.2 Tarjetas KPI
Mostrar métricas del mes actual, recalculadas con los filtros activos cuando aplique.

#### KPI 1. Total Ventas Radicadas
- Valor: número entero.
- Tooltip:
  `Cantidad total de ventas radicadas en el período consultado.`

#### KPI 2. Comercios Activos con Ventas
- Valor: número entero de comercios únicos.
- Tooltip:
  `Cantidad de comercios aliados con al menos una venta radicada en el período.`

#### KPI 3. Alertas de Soportes Rechazados
- Valor: número entero.
- Regla:
  ventas con al menos un soporte marcado como rechazado, corrupto, faltante o inconsistente.
- Color:
  tono ámbar o rojo si el valor es mayor a 0.

### A.3 Filtros

#### Filtros visibles
- `Comercio Origen`
  - tipo: `Select` con búsqueda
  - opción por defecto: `Todos los comercios`
- `Línea de Negocio`
  - opciones:
    - `Todas`
    - `Movilidad`
    - `Construcción`
    - `Tecnología`
    - `Electrodomésticos`
- `Estado General`
  - opciones sugeridas:
    - `Todos`
    - `Radicado`
    - `En validación`
    - `Soportes observados`
    - `Pendiente liquidación`
    - `Pagado`
    - `Bloqueado`
- `Rango de Fechas`
  - `Fecha desde`
  - `Fecha hasta`

#### Reglas UX
- Aplicación automática con debounce de 300 ms para selects.
- En rango de fechas, aplicar al confirmar ambos extremos.
- Mostrar botón `Limpiar filtros`.
- Mantener filtros en query string para persistencia:
  - `commerceId`
  - `businessLine`
  - `status`
  - `from`
  - `to`
  - `page`

### A.4 Acción principal
- Botón primario secundario visual: `Exportar Reporte General`
- Menú asociado:
  - `Exportar Excel`
  - `Exportar CSV`

#### Regla
- Exporta exactamente el conjunto filtrado actual.
- Si el volumen es alto, ejecutar exportación asíncrona y mostrar toast:
  `El reporte se está preparando. Le notificaremos cuando esté disponible.`

## B. Tabla de Monitoreo General

### Objetivo
Dar visibilidad operativa limpia, rápida y trazable.

### Columnas

1. `ID Transacción`
- tipo: texto alfanumérico
- ejemplo: `T-001`, `M-004`, `C-008`, `E-015`
- comportamiento:
  clic opcional para abrir ficha

2. `Comercio`
- contenido:
  - nombre del comercio
  - línea secundaria opcional con NIT en `text-xs text-muted-foreground`

3. `Cliente`
- contenido:
  - nombre completo
  - línea secundaria opcional con cédula

4. `Fecha Radicación`
- formato:
  - línea 1: `DD/MM/AAAA`
  - línea 2: `hh:mm a. m. / p. m.`

5. `Valor Total Venta`
- formato moneda:
  - `$ COP`
  - alineación derecha

6. `Línea de Negocio`
- badge visual por color:
  - `Tecnología`: azul
  - `Electrodomésticos`: verde
  - `Construcción`: amarillo
  - `Movilidad`: violeta
  - `Mixta`: gris oscuro

7. `Estado del Flujo`
- badge semántico:
  - `Radicado`: azul
  - `En validación`: ámbar
  - `Soportes observados`: rojo
  - `Pendiente liquidación`: naranja
  - `Pagado`: verde
  - `Bloqueado`: gris/rojo

8. `Acciones`
- botón: `Ver Ficha de Venta`
- menú secundario:
  - `Reasignar/Editar Estado`
  - `Desbloquear Registro`
  - `Ver soportes`

### Reglas de tabla
- Tabla con scroll horizontal controlado.
- Orden por defecto: `Fecha Radicación desc`.
- Paginación sugerida:
  - 10, 20, 50 por página para escritorio
  - valor inicial recomendado: 20
- Estado vacío:
  `No se encontraron ventas para los criterios seleccionados.`

## C. Ficha expandible de venta

### Patrón recomendado
- Desktop: `Drawer` lateral derecho ancho.
- Tablet/móvil: `Sheet` fullscreen.

### C.1 Sección 1: Datos de contacto
Bloque solo lectura.

#### Cliente
- Nombre completo
- Documento
- Celular
- Correo
- Dirección
- Ciudad
- Departamento
- Cuenta contrato

#### Comercio
- Nombre del comercio
- NIT
- Ciudad
- Departamento
- Línea principal
- Asesor responsable, si aplica

#### Venta
- ID transacción
- Fecha de radicación
- Total bruto
- Neto estimado informativo
- Número de cuotas

### C.2 Sección 2: Trazabilidad / Log de estados

#### Componente
- Línea de tiempo vertical.

#### Cada evento debe mostrar
- estado anterior -> estado nuevo
- usuario que ejecutó la acción
- rol del usuario
- fecha y hora
- comentario u observación
- origen de acción:
  - `Automático`
  - `Comercio`
  - `Admin`
  - `SuperUser`

#### Caso sin historia
- Mostrar evento inicial:
  `Venta radicada por el comercio`

### C.3 Sección 3: Visor de soportes

#### Vista
- Lista de documentos con:
  - nombre de soporte
  - tipo
  - estado de validación
  - fecha de carga
  - acción `Ver`
  - acción `Descargar`

#### Agrupación recomendada
- `Soportes globales`
- `Soportes por ítem`

#### Alertas visibles
- soporte faltante
- soporte rechazado
- archivo corrupto
- URL inválida

### C.4 Sección 4: Acciones de superusuario

Visible solo si:
- `viewerRole === "ADMIN"`
- `permissions.superuserSalesControl === true`

#### Acciones
- `Forzar Cambio de Estado`
- `Desbloquear Registro`
- `Marcar soporte para recarga`

#### Reglas
- Toda acción exige:
  - motivo obligatorio
  - confirmación
  - registro en trazabilidad
- No permite modificar:
  - valor de venta
  - cuota
  - fórmulas financieras
  - dispersión

## 6. Reglas de negocio

### Supervisión global
- El Admin General ve ventas de todos los comercios activos e históricos.
- Puede filtrar por comercio y línea sin restricción territorial.

### Estados del flujo
- El estado principal debe provenir de una fuente única del backend.
- Si existen estados financieros y operativos separados, esta vista debe consumir una **versión consolidada de lectura**.

### Alertas de soportes
- Una venta entra en alerta si:
  - falta un soporte obligatorio
  - un soporte está rechazado
  - el archivo no abre
  - el soporte no coincide con el ítem esperado

### Desbloqueo de registro
- Solo aplica cuando la venta quedó atascada por error técnico u operativo.
- Debe guardar:
  - quién desbloqueó
  - cuándo
  - por qué

### Cambio forzado de estado
- No reemplaza la historia.
- Debe generar un nuevo evento de trazabilidad.
- Debe exigir comentario de auditoría.

### Exportación
- Debe respetar exactamente los filtros activos.
- Debe incluir columnas de auditoría mínimas:
  - ID
  - comercio
  - cliente
  - fecha
  - línea
  - estado
  - total bruto
  - neto informativo
  - cantidad de soportes
  - alertas

## 7. Estados de interfaz

### Loading
- skeleton para KPIs
- skeleton para filtros
- 8 filas skeleton en tabla

### Empty
- mensaje claro
- CTA opcional `Limpiar filtros`

### Error
- mensaje:
  `No fue posible cargar el control general de ventas. Intente nuevamente.`
- botón `Reintentar`

### Sin permisos
- mensaje:
  `No tiene permisos para acceder al control global de ventas.`

## 8. Criterios UX/UI

### Visual
- Mantener lenguaje visual del dashboard actual.
- Priorizar legibilidad sobre densidad extrema.
- Usar badges de color consistentes por estado y línea de negocio.

### Accesibilidad
- Contraste AA.
- Tooltips descriptivos en KPI y acciones sensibles.
- Estados con texto, no solo color.
- Navegación por teclado para tabla y drawer.

### Rendimiento
- Paginación server-side.
- Filtros server-side.
- Exportación asíncrona para grandes volúmenes.
- Carga diferida de la ficha y soportes.

## 9. Contrato JSON propuesto para esta vista

```json
{
  "meta": {
    "viewerRole": "ADMIN",
    "permissions": {
      "superuserSalesControl": true,
      "canExportGeneralReport": true,
      "canForceStatusChange": true,
      "canUnlockSale": true
    },
    "generatedAt": "2026-07-24T10:30:00.000Z"
  },
  "filters": {
    "applied": {
      "commerceId": null,
      "businessLine": "ALL",
      "status": "ALL",
      "from": null,
      "to": null,
      "page": 1,
      "pageSize": 20
    },
    "options": {
      "commerces": [
        {
          "id": "a649b403-f32f-4129-b822-3f71c414c543",
          "name": "Históricos S.A.S.",
          "nit": "901234567-8"
        }
      ],
      "businessLines": [
        "MOVILIDAD",
        "CONSTRUCCION",
        "TECNOLOGIA",
        "ELECTRODOMESTICOS"
      ],
      "statuses": [
        "RADICADO",
        "EN_VALIDACION",
        "SOPORTES_OBSERVADOS",
        "PENDIENTE_LIQUIDACION",
        "PAGADO",
        "BLOQUEADO"
      ]
    }
  },
  "kpis": {
    "month": {
      "totalSalesFiled": 184,
      "activeCommercesWithSales": 27,
      "supportAlerts": 12
    }
  },
  "table": {
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "totalItems": 184,
      "totalPages": 10
    },
    "rows": [
      {
        "id": "sale_01",
        "transactionCode": "T-014",
        "commerce": {
          "id": "a649b403-f32f-4129-b822-3f71c414c543",
          "name": "Históricos S.A.S.",
          "nit": "901234567-8"
        },
        "client": {
          "fullName": "María Fernanda López",
          "documentNumber": "1032456789"
        },
        "filedAt": "2026-07-24T14:27:00.000Z",
        "saleTotal": 6430000,
        "netValueReadOnly": 5710000,
        "businessLine": {
          "code": "TECNOLOGIA",
          "label": "Tecnología",
          "tone": "blue"
        },
        "flowStatus": {
          "code": "PENDIENTE_LIQUIDACION",
          "label": "Pendiente liquidación",
          "tone": "amber"
        },
        "supportSummary": {
          "total": 6,
          "rejected": 1,
          "missing": 0
        },
        "actions": {
          "canView": true,
          "canForceStatusChange": true,
          "canUnlock": false
        }
      }
    ]
  },
  "detail": {
    "saleId": "sale_01",
    "header": {
      "transactionCode": "T-014",
      "status": "PENDIENTE_LIQUIDACION",
      "filedAt": "2026-07-24T14:27:00.000Z"
    },
    "contact": {
      "client": {
        "fullName": "María Fernanda López",
        "documentNumber": "1032456789",
        "phone": "3001234567",
        "email": "cliente@gmail.com",
        "address": "Calle 12 # 45-67",
        "city": "Neiva",
        "department": "Huila",
        "contractAccount": "85412618"
      },
      "commerce": {
        "id": "a649b403-f32f-4129-b822-3f71c414c543",
        "name": "Históricos S.A.S.",
        "nit": "901234567-8",
        "city": "Neiva",
        "department": "Huila",
        "businessLine": "Tecnología",
        "advisorName": "Andrea Pérez"
      },
      "sale": {
        "grossValue": 6430000,
        "netValueReadOnly": 5710000,
        "installments": 12
      }
    },
    "timeline": [
      {
        "id": "evt_01",
        "fromStatus": null,
        "toStatus": "RADICADO",
        "performedBy": "comercio.prueba@appmototool.com",
        "performedByRole": "COMERCIO",
        "performedAt": "2026-07-24T14:27:00.000Z",
        "source": "COMERCIO",
        "comment": "Venta radicada por el comercio."
      },
      {
        "id": "evt_02",
        "fromStatus": "RADICADO",
        "toStatus": "PENDIENTE_LIQUIDACION",
        "performedBy": "andrea.legal@appmototool.com",
        "performedByRole": "ADMIN",
        "performedAt": "2026-07-24T15:10:00.000Z",
        "source": "ADMIN",
        "comment": "Validación documental completada."
      }
    ],
    "supports": {
      "global": [
        {
          "id": "sup_01",
          "label": "Documento de identidad del cliente",
          "type": "CLIENT_ID",
          "status": "VALIDO",
          "uploadedAt": "2026-07-24T14:26:10.000Z",
          "url": "https://..."
        }
      ],
      "items": [
        {
          "itemIndex": 1,
          "businessLine": "Tecnología",
          "documents": [
            {
              "id": "sup_02",
              "label": "Foto del producto 1",
              "type": "PRODUCT_PHOTO",
              "status": "VALIDO",
              "uploadedAt": "2026-07-24T14:26:20.000Z",
              "url": "https://..."
            }
          ]
        }
      ]
    },
    "superuserActions": {
      "canForceStatusChange": true,
      "canUnlockSale": true,
      "allowedTargetStatuses": [
        "RADICADO",
        "EN_VALIDACION",
        "SOPORTES_OBSERVADOS",
        "PENDIENTE_LIQUIDACION",
        "PAGADO",
        "BLOQUEADO"
      ]
    }
  }
}
```

## 10. Recomendación técnica de implementación

### Frontend
- Nuevo componente recomendado:
  - `components/sales/admin-general-sales-control.tsx`
- Reutilizables:
  - badges
  - tabla base
  - drawer
  - filtros tipo `Select`

### Backend
- Nuevo loader recomendado:
  - `lib/admin-general-sales.ts`

### Capacidades del loader
- KPIs agregados
- filtros server-side
- paginación server-side
- detalle de ficha por venta
- consolidación de trazabilidad
- resumen de soportes

## 11. Decisiones funcionales cerradas

- La vista es de **supervisión operativa**, no de liquidación.
- Los montos netos solo se muestran como lectura informativa.
- Las acciones críticas deben dejar auditoría obligatoria.
- La exportación se basa en el filtro activo.
- El detalle de soportes debe respetar la lógica actual de:
  - soportes globales por transacción
  - soportes por ítem para mercancía

## 12. Siguiente paso recomendado

En local, construir primero:

1. Loader server-side para KPIs + tabla.
2. Tabla operativa limpia para `ADMIN`.
3. Drawer de ficha con datos, timeline y soportes.
4. Acciones de superusuario detrás de permiso explícito.

