export type CorresponsabilidadContractData = {
  nombre_comercio: string;
  nit_comercio: string;
  representante_legal: string;
  actividad_economica: string;
  entidad_financiera: string;
  tasa_redescuento: string;
};

const CONTRACT_TEMPLATE = `CONTRATO DE CORRESPONSABILIDAD COMERCIAL Y PRESTACIÓN DE SERVICIOS

Entre los suscritos a saber, por una parte MOTOTOOL PLATAFORMA, en adelante EL PROVEEDOR, y por la otra parte, el comercio que se relaciona a continuación:
- Razón Social / Comercio: {{nombre_comercio}}
- NIT / Identificación: {{nit_comercio}}
- Representante Legal: {{representante_legal}}
- Actividad Económica: {{actividad_economica}}
- Entidad Financiera: {{entidad_financiera}}

Quien para los efectos del presente documento se denominará EL COMERCIO, se ha convenido celebrar el presente Contrato de Corresponsabilidad, el cual se regirá por las siguientes cláusulas:

CLÁUSULAS

PRIMERA. OBJETO: El presente contrato tiene por objeto regular la alianza comercial y operativa entre EL PROVEEDOR y EL COMERCIO para el uso de la plataforma digital Mototool, permitiendo la gestión de transacciones comerciales y operativas autorizadas según los perfiles asignados.

SEGUNDA. CONDICIONES ECONÓMICAS (TASA DE REDESCUENTO): EL COMERCIO acepta que por cada transacción efectiva realizada y procesada a través de la plataforma, se aplicará una tasa de redescuento del {{tasa_redescuento}}, valor que será retenido o liquidado según los ciclos operativos acordados entre las partes.

TERCERA. VIGENCIA Y ACTIVACIÓN: El presente contrato entrará en vigencia a partir de la firma digital (vía OTP o respaldo manual) y la posterior asignación del código de comercio consecutivo oficial. Su duración será indefinida, pero podrá ser terminado por cualquiera de las partes con un previo aviso no menor a treinta (30) días calendario.

CUARTA. CONFIDENCIALIDAD Y PROTECCIÓN DE DATOS: Las partes se comprometen a guardar estricta confidencialidad sobre la información técnica, comercial y de usuarios a la que tengan acceso en el desarrollo de este contrato, cumpliendo a cabalidad con la normatividad vigente de protección de datos personales.

Para constancia de aceptación de los términos anteriores, se procede a la firma electrónica del presente documento a través de los mecanismos habilitados en la plataforma.`;

function normalizeReplacement(value: string) {
  const normalized = value.trim();
  return normalized.length > 0 ? normalized : "—";
}

export function buildCorresponsabilidadContractText(input: CorresponsabilidadContractData) {
  return CONTRACT_TEMPLATE.replaceAll("{{nombre_comercio}}", normalizeReplacement(input.nombre_comercio))
    .replaceAll("{{nit_comercio}}", normalizeReplacement(input.nit_comercio))
    .replaceAll("{{representante_legal}}", normalizeReplacement(input.representante_legal))
    .replaceAll("{{actividad_economica}}", normalizeReplacement(input.actividad_economica))
    .replaceAll("{{entidad_financiera}}", normalizeReplacement(input.entidad_financiera))
    .replaceAll("{{tasa_redescuento}}", normalizeReplacement(input.tasa_redescuento));
}
