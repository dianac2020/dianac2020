const PLATFORM_BRAND = "Mototool";
const PLATFORM_LEGAL_NAME = "Appmototool";
const OPERATION_TITLE = "CONSTANCIA ELECTRÓNICA DE LA OPERACIÓN DE COMPRA FINANCIADA";
const LEGAL_DISCLAIMER =
  "De conformidad con la Ley 527 de 1999 y la Ley 1480 de 2011, el comprador dispone de tres (3) días calendario a partir de la fecha de compra para reportar inconsistencias. Transcurrido este plazo sin comunicación oficial, la entrega y los datos de la operación se darán por aceptados conforme.";

type SaleReceiptEmailItem = {
  itemNumber: number;
  businessLine: string;
  description: string;
  reference: string;
  identifier: string;
  identifierLabel: string;
  quantity: number;
  unitValue: number;
  totalValue: number;
};

type SaleReceiptEmailPayload = {
  operationDate: string;
  operationCode: string;
  logoUrl: string;
  financialEntityLabel: string;
  commerce: {
    businessName: string;
    nit: string;
    city: string | null;
    department: string | null;
  };
  client: {
    fullName: string;
    documentNumber: string;
    phone: string | null;
    email: string;
    address: string | null;
    city: string | null;
    department: string | null;
  };
  sale: {
    installments: number;
    totalValue: number;
  };
  items: SaleReceiptEmailItem[];
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "America/Bogota",
  }).format(new Date(value));
}

function renderDataRow(label: string, value: string) {
  return `
    <div style="padding: 12px 0; border-bottom: 1px solid #d7e0ea;">
      <div style="font-size: 12px; font-weight: 700; color: #4b5c6d; text-transform: uppercase; letter-spacing: 0.03em;">${escapeHtml(label)}</div>
      <div style="margin-top: 6px; font-size: 14px; color: #132433; line-height: 1.5;">${escapeHtml(value)}</div>
    </div>
  `;
}

function renderCompactPair(pairs: Array<{ label: string; value: string }>) {
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr>
        ${pairs
          .map(
            (p, idx) => `
              <td style="width: 50%; ${idx % 2 === 0 ? "padding-right: 10px;" : "padding-left: 10px;"} vertical-align: top;">
                ${renderDataRow(p.label, p.value)}
              </td>
            `,
          )
          .join("")}
      </tr>
    </table>
  `;
}

function buildLocationLine(city: string | null, department: string | null) {
  const cityPart = city?.trim() || "No registrada";
  const deptPart = department?.trim() || "No registrado";
  if (cityPart === "No registrada" && deptPart === "No registrado") return "No registrada";
  if (cityPart === "No registrada") return deptPart;
  if (deptPart === "No registrado") return cityPart;
  return `${cityPart} - ${deptPart}`;
}

function renderTableRows(items: SaleReceiptEmailItem[]) {
  return items
    .map(
      (item) => `
        <tr>
          <td style="padding: 10px 8px; border-bottom: 1px solid #d7e0ea; font-size: 13px; color: #132433;">${item.itemNumber}</td>
          <td style="padding: 10px 8px; border-bottom: 1px solid #d7e0ea; font-size: 13px; color: #132433;">${escapeHtml(item.businessLine)}</td>
          <td style="padding: 10px 8px; border-bottom: 1px solid #d7e0ea; font-size: 13px; color: #132433;">${escapeHtml(item.description)}</td>
          <td style="padding: 10px 8px; border-bottom: 1px solid #d7e0ea; font-size: 13px; color: #132433;">${escapeHtml(item.reference)}</td>
          <td style="padding: 10px 8px; border-bottom: 1px solid #d7e0ea; font-size: 13px; color: #132433;">${escapeHtml(`${item.identifierLabel}: ${item.identifier}`)}</td>
          <td style="padding: 10px 8px; border-bottom: 1px solid #d7e0ea; font-size: 13px; color: #132433; text-align: center;">${item.quantity}</td>
          <td style="padding: 10px 8px; border-bottom: 1px solid #d7e0ea; font-size: 13px; color: #132433; text-align: right;">${formatCurrency(item.unitValue)}</td>
          <td style="padding: 10px 8px; border-bottom: 1px solid #d7e0ea; font-size: 13px; color: #132433; text-align: right;">${formatCurrency(item.totalValue)}</td>
        </tr>
      `,
    )
    .join("");
}

export function buildSaleReceiptEmailHtml(payload: SaleReceiptEmailPayload) {
  const clientPhone = payload.client.phone?.trim() || "No registrado";
  const clientAddress = payload.client.address?.trim() || "No registrada";
  const clientLocation = buildLocationLine(payload.client.city, payload.client.department);
  const commerceLocation = buildLocationLine(payload.commerce.city, payload.commerce.department);

  return `
    <!doctype html>
    <html lang="es">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${OPERATION_TITLE}</title>
      </head>
      <body style="margin: 0; padding: 0; background: #eef3f8; font-family: Arial, Helvetica, sans-serif; color: #132433;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background: #eef3f8; padding: 24px 12px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 960px; background: #ffffff; border-radius: 18px; overflow: hidden; border: 1px solid #d7e0ea;">
                <tr>
                  <td style="padding: 28px 24px 20px; background: #ffffff; text-align: center; border-bottom: 1px solid #d7e0ea;">
                    <img src="${escapeHtml(payload.logoUrl)}" alt="${PLATFORM_BRAND}" width="176" style="width: 176px; max-width: 100%; height: auto; display: inline-block; margin: 0 auto;" />
                  </td>
                </tr>
                <tr>
                  <td style="padding: 24px; background: #002f54; text-align: left;">
                    <div style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #b9d7ee; font-weight: 700;">
                      Constancia Electrónica
                    </div>
                    <div style="margin-top: 10px; font-size: 28px; line-height: 1.15; color: #ffffff; font-weight: 800;">
                      ${OPERATION_TITLE}
                    </div>
                    <div style="margin-top: 12px; font-size: 14px; line-height: 1.6; color: #d6e6f3;">
                      Documento generado automáticamente por la plataforma Mototool como constancia electrónica de la operación registrada.
                    </div>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 24px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="padding-bottom: 18px;">
                          <div style="font-size: 16px; font-weight: 800; color: #002f54;">Información de la Compra</div>
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                            <tr>
                              <td style="width: 33.33%; padding-right: 12px; vertical-align: top;">${renderDataRow("FECHA DE LA COMPRA", formatDate(payload.operationDate))}</td>
                              <td style="width: 33.33%; padding-right: 12px; vertical-align: top;">${renderDataRow("ID INTELIGENTE GENERADO", payload.operationCode)}</td>
                              <td style="width: 33.33%; vertical-align: top;">${renderDataRow("ENTIDAD FINANCIADORA", payload.financialEntityLabel)}</td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top: 28px;">
                      <tr>
                        <td style="padding-bottom: 18px;">
                          <div style="font-size: 16px; font-weight: 800; color: #002f54;">Información de la Operación</div>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-right: 12px; vertical-align: top;">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                            <tr>
                              <td style="width: 50%; padding-right: 12px; vertical-align: top;">
                                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border: 1px solid #d7e0ea; border-radius: 16px; overflow: hidden;">
                                  <tr>
                                    <td style="padding: 14px 18px; background: #e9f6ef; font-size: 16px; font-weight: 800; color: #1b5e20;">
                                      Comercio Aliado
                                    </td>
                                  </tr>
                                  <tr>
                                    <td style="padding: 8px 18px 18px;">
                                      ${renderDataRow("Razón Social / Nombre Comercio", payload.commerce.businessName)}
                                      ${renderCompactPair([
                                        { label: "NIT", value: payload.commerce.nit },
                                        { label: "Ciudad / Departamento", value: commerceLocation },
                                      ])}
                                    </td>
                                  </tr>
                                </table>
                              </td>
                              <td style="width: 50%; padding-left: 12px; vertical-align: top;">
                                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border: 1px solid #d7e0ea; border-radius: 16px; overflow: hidden;">
                                  <tr>
                                    <td style="padding: 14px 18px; background: #e8f1fb; font-size: 16px; font-weight: 800; color: #0f4c81;">
                                      Comprador
                                    </td>
                                  </tr>
                                  <tr>
                                    <td style="padding: 8px 18px 18px;">
                                      ${renderCompactPair([
                                        { label: "Nombre Completo", value: payload.client.fullName },
                                        { label: "Documento", value: `CC ${payload.client.documentNumber}` },
                                      ])}
                                      ${renderCompactPair([
                                        { label: "Celular", value: clientPhone },
                                        { label: "Correo Electrónico", value: payload.client.email },
                                      ])}
                                      ${renderCompactPair([
                                        { label: "Dirección", value: clientAddress },
                                        { label: "Ciudad / Departamento", value: clientLocation },
                                      ])}
                                    </td>
                                  </tr>
                                </table>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top: 28px; border: 1px solid #d7e0ea; border-radius: 16px; overflow: hidden;">
                      <tr>
                        <td style="padding: 14px 18px; background: #002f54; font-size: 16px; font-weight: 800; color: #ffffff;">
                          Productos Adquiridos
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 0;">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse: collapse;">
                            <thead>
                              <tr style="background: #f4f8fb;">
                                <th style="padding: 10px 8px; text-align: left; font-size: 12px; color: #4b5c6d;">Item</th>
                                <th style="padding: 10px 8px; text-align: left; font-size: 12px; color: #4b5c6d;">Línea</th>
                                <th style="padding: 10px 8px; text-align: left; font-size: 12px; color: #4b5c6d;">Descripción</th>
                                <th style="padding: 10px 8px; text-align: left; font-size: 12px; color: #4b5c6d;">Referencia</th>
                                <th style="padding: 10px 8px; text-align: left; font-size: 12px; color: #4b5c6d;">Serial/Identificador</th>
                                <th style="padding: 10px 8px; text-align: center; font-size: 12px; color: #4b5c6d;">Cantidad</th>
                                <th style="padding: 10px 8px; text-align: right; font-size: 12px; color: #4b5c6d;">Valor Unitario</th>
                                <th style="padding: 10px 8px; text-align: right; font-size: 12px; color: #4b5c6d;">Valor Total</th>
                              </tr>
                            </thead>
                            <tbody>
                              ${renderTableRows(payload.items)}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    </table>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top: 20px;">
                      <tr>
                        <td style="padding-right: 12px; vertical-align: top;">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border: 1px solid #d7e0ea; border-radius: 16px; overflow: hidden;">
                            <tr>
                              <td style="padding: 14px 18px; background: #f7fbff; font-size: 15px; font-weight: 800; color: #002f54;">
                                Resumen de la Compra
                              </td>
                            </tr>
                            <tr>
                              <td style="padding: 16px 18px;">
                                <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: #4b5c6d; font-weight: 700;">Valor total de la compra</div>
                                <div style="margin-top: 8px; font-size: 28px; color: #1b5e20; font-weight: 800;">${formatCurrency(payload.sale.totalValue)}</div>
                              </td>
                            </tr>
                          </table>
                        </td>
                        <td style="padding-left: 12px; vertical-align: top;">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border: 1px solid #d7e0ea; border-radius: 16px; overflow: hidden;">
                            <tr>
                              <td style="padding: 14px 18px; background: #f7fbff; font-size: 15px; font-weight: 800; color: #002f54;">
                                Plazo de la Operación
                              </td>
                            </tr>
                            <tr>
                              <td style="padding: 16px 18px;">
                                <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: #4b5c6d; font-weight: 700;">Número de cuotas</div>
                                <div style="margin-top: 8px; font-size: 28px; color: #0f4c81; font-weight: 800;">${payload.sale.installments}</div>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top: 28px; border: 1px solid #d7e0ea; border-radius: 16px; overflow: hidden;">
                      <tr>
                        <td style="padding: 14px 18px; background: #002f54; font-size: 16px; font-weight: 800; color: #ffffff;">
                          Blindaje Legal de la Venta
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 18px; font-size: 14px; line-height: 1.7; color: #132433;">
                          ${escapeHtml(LEGAL_DISCLAIMER)}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
}
