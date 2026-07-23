import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Start seeding ...');

  const defaultInternalPassword = await hash('Appmototool2026!', 10);
  const defaultTestLegalRepEmail = 'soportemototool2026@gmail.com';
  const defaultTestLegalRepName = 'Representante Pruebas Mototool';
  const defaultTestBankName = 'Davivienda';
  const defaultTestBankAccountNumber = '1234567890';
  const defaultTestBankAccountType = 'AHORROS';

  await prisma.saleEvidence.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.commerceAttachment.deleteMany();
  await prisma.user.deleteMany();
  await prisma.commerce.deleteMany();
  await prisma.product.deleteMany();
  await prisma.client.deleteMany();

  const admin = await prisma.user.create({
    data: {
      email: 'diego.direccion@appmototool.com',
      name: 'Diego Andrés',
      role: 'ADMIN',
      password: defaultInternalPassword,
      active: true,
    },
  });

  const asesorComercial = await prisma.user.create({
    data: {
      email: 'paola.comercial@appmototool.com',
      name: 'Paola',
      role: 'ASESOR_COMERCIAL',
      password: defaultInternalPassword,
      canCreateAdvisors: true,
      codigoAsesor: 'ASE-8122BF82',
      cedula: '1014234567',
      active: true,
    },
  });

  const avanti = await prisma.user.create({
    data: {
      email: 'supervisor.contrato@appmototool.com',
      name: 'Supervisor de Contrato',
      role: 'ALIADO_AVANTI',
      password: defaultInternalPassword,
      active: true,
    },
  });

  const cumplimiento = await prisma.user.create({
    data: {
      email: 'andrea.legal@appmototool.com',
      name: 'Andrea',
      role: 'OFICIAL_CUMPLIMIENTO',
      password: defaultInternalPassword,
      active: true,
    },
  });

  const gestorFinanciero = await prisma.user.create({
    data: {
      email: 'operaciones.mf@appmototool.com',
      name: 'Operaciones MF',
      role: 'GESTOR_FINANCIERO',
      password: defaultInternalPassword,
      active: true,
    },
  });

  const managerApprovedCommerce = await prisma.commerce.create({
    data: {
      advisorOwnerId: asesorComercial.id,
      nit: '900444555-6',
      businessName: 'Comercializadora pruebas 13',
      city: 'Bogotá',
      department: 'Cundinamarca',
      legalRep: 'Diana Torres',
      legalRepresentative: 'Diana Torres',
      legalRepEmail: defaultTestLegalRepEmail,
      businessLine: 'Electrodomésticos',
      bankName: 'Davivienda',
      bankAccountNumber: '12345678901',
      bankAccountType: 'AHORROS',
      redescuentoPct: 0.05,
      status: 'PENDING',
      onboardingStep: 'MANAGER_APPROVED',
      complianceDecision: 'APPROVED',
      complianceReviewedById: cumplimiento.id,
      complianceReviewedAt: new Date(),
      avantiVerifiedLocal: true,
      avantiVerifiedRep: true,
      avantiVerifiedExperience: true,
      avantiNotes: 'La visita en sitio fue satisfactoria y el comercio está listo para formalización con MF.',
      avantiStatus: 'APPROVED',
      attachments: {
        create: [
          { type: 'CAMARA_COMERCIO', url: '/mock-files/camara_avanti_aprobado.pdf' },
          { type: 'RUT', url: '/mock-files/rut_avanti_aprobado.pdf' },
          { type: 'DECLARACION_JURAMENTADA', url: '/mock-files/declaracion_avanti_aprobado.pdf' },
          { type: 'AUTORIZACION_CONSULTA', url: '/mock-files/autorizacion_avanti_aprobado.pdf' },
          { type: 'CEDULA_REPRESENTANTE', url: '/mock-files/cedula_avanti_aprobado.pdf' },
          { type: 'ESTADOS_FINANCIEROS', url: '/mock-files/estados_avanti_aprobado.pdf' },
          { type: 'FOTO_FACHADA', url: '/mock-files/fachada_avanti_aprobado.jpg' },
          { type: 'BANK_CERTIFICATION', url: '/mock-files/certificacion_bancaria_avanti_aprobado.pdf' },
        ],
      },
    },
  });

  const avantiRejectedCommerce = await prisma.commerce.create({
    data: {
      advisorOwnerId: asesorComercial.id,
      nit: '900666777-8',
      businessName: 'Comercializadora pruebas 12',
      city: 'Medellín',
      department: 'Antioquia',
      legalRep: 'Nicolás Duarte',
      legalRepresentative: 'Nicolás Duarte',
      legalRepEmail: defaultTestLegalRepEmail,
      businessLine: 'Ferretería',
      bankName: 'Bancolombia',
      bankAccountNumber: '22345678901',
      bankAccountType: 'CORRIENTE',
      redescuentoPct: 0.07,
      status: 'REJECTED',
      onboardingStep: 'FIELD_VALIDATION',
      complianceDecision: 'APPROVED',
      complianceReviewedById: cumplimiento.id,
      complianceReviewedAt: new Date(),
      avantiVerifiedLocal: true,
      avantiVerifiedRep: false,
      avantiVerifiedExperience: false,
      avantiNotes: 'Durante la visita no se evidenció presencia del representante legal ni experiencia operativa suficiente.',
      avantiStatus: 'REJECTED',
      rejectedAt: new Date(),
      attachments: {
        create: [
          { type: 'CAMARA_COMERCIO', url: '/mock-files/camara_avanti_rechazado.pdf' },
          { type: 'RUT', url: '/mock-files/rut_avanti_rechazado.pdf' },
          { type: 'DECLARACION_JURAMENTADA', url: '/mock-files/declaracion_avanti_rechazado.pdf' },
          { type: 'AUTORIZACION_CONSULTA', url: '/mock-files/autorizacion_avanti_rechazado.pdf' },
          { type: 'CEDULA_REPRESENTANTE', url: '/mock-files/cedula_avanti_rechazado.pdf' },
          { type: 'ESTADOS_FINANCIEROS', url: '/mock-files/estados_avanti_rechazado.pdf' },
          { type: 'FOTO_FACHADA', url: '/mock-files/fachada_avanti_rechazado.jpg' },
          { type: 'BANK_CERTIFICATION', url: '/mock-files/certificacion_bancaria_avanti_rechazado.pdf' },
        ],
      },
    },
  });

  const activatedCommerce = await prisma.commerce.create({
    data: {
      advisorOwnerId: asesorComercial.id,
      nit: '900888999-0',
      businessName: 'Comercio Activado Historico S.A.S',
      city: 'Bogotá',
      department: 'Cundinamarca',
      legalRep: defaultTestLegalRepName,
      legalRepresentative: defaultTestLegalRepName,
      legalRepEmail: defaultTestLegalRepEmail,
      businessLine: 'Tecnología',
      bankName: defaultTestBankName,
      bankAccountNumber: defaultTestBankAccountNumber,
      bankAccountType: defaultTestBankAccountType,
      redescuentoPct: 0.05,
      status: 'ACTIVE',
      onboardingStep: 'COMPLETED',
      commerceCode: 'COM-010',
      complianceDecision: 'APPROVED',
      complianceReviewedById: cumplimiento.id,
      complianceReviewedAt: new Date(),
      avantiVerifiedLocal: true,
      avantiVerifiedRep: true,
      avantiVerifiedExperience: true,
      avantiNotes: 'Visita aprobada sin novedades.',
      avantiStatus: 'APPROVED',
      contractUrl: '/mock-files/contrato_demo.pdf',
      activatedById: gestorFinanciero.id,
      activatedAt: new Date(),
      user: {
        create: {
          email: 'comercio.prueba@appmototool.com',
          name: 'Comercio Prueba',
          role: 'COMERCIO',
          password: defaultInternalPassword,
          active: true,
        },
      },
      attachments: {
        create: [
          { type: 'CAMARA_COMERCIO', url: '/mock-files/camara_activado.pdf' },
          { type: 'RUT', url: '/mock-files/rut_activado.pdf' },
          { type: 'DECLARACION_JURAMENTADA', url: '/mock-files/declaracion_activado.pdf' },
          { type: 'AUTORIZACION_CONSULTA', url: '/mock-files/autorizacion_activado.pdf' },
          { type: 'CEDULA_REPRESENTANTE', url: '/mock-files/cedula_activado.pdf' },
          { type: 'ESTADOS_FINANCIEROS', url: '/mock-files/estados_activado.pdf' },
          { type: 'FOTO_FACHADA', url: '/mock-files/fachada_activado.jpg' },
          { type: 'CONTRATO_CORRESPONSABILIDAD_FIRMADO', url: '/mock-files/contrato_demo.pdf' },
          { type: 'BANK_CERTIFICATION', url: '/mock-files/certificacion_bancaria_activado.pdf' },
        ],
      },
    },
  });

  const pendingCommerceTwo = await prisma.commerce.create({
    data: {
      advisorOwnerId: asesorComercial.id,
      nit: '900777888-9',
      businessName: 'Comercio Pendiente Dos S.A.S',
      city: 'Barranquilla',
      department: 'Atlántico',
      legalRep: 'Jorge Ramírez',
      legalRepresentative: 'Jorge Ramírez',
      legalRepEmail: defaultTestLegalRepEmail,
      businessLine: 'Ferretería',
      bankName: 'Banco de Bogota',
      bankAccountNumber: '42345678901',
      bankAccountType: 'AHORROS',
      redescuentoPct: 0.05,
      status: 'PENDING',
      onboardingStep: 'LEGAL_VALIDATION',
      attachments: {
        create: [
          { type: 'CAMARA_COMERCIO', url: '/mock-files/camara_pendiente_2.pdf' },
          { type: 'RUT', url: '/mock-files/rut_pendiente_2.pdf' },
          { type: 'DECLARACION_JURAMENTADA', url: '/mock-files/declaracion_pendiente_2.pdf' },
          { type: 'AUTORIZACION_CONSULTA', url: '/mock-files/autorizacion_pendiente_2.pdf' },
          { type: 'CEDULA_REPRESENTANTE', url: '/mock-files/cedula_pendiente_2.pdf' },
          { type: 'ESTADOS_FINANCIEROS', url: '/mock-files/estados_pendiente_2.pdf' },
          { type: 'BANK_CERTIFICATION', url: '/mock-files/certificacion_bancaria_pendiente_2.pdf' },
        ],
      },
    },
  });

  const pendingCommerce = await prisma.commerce.create({
    data: {
      advisorOwnerId: asesorComercial.id,
      nit: '900111222-3',
      businessName: 'Comercio Pendiente S.A.S',
      city: 'Cali',
      department: 'Valle del Cauca',
      legalRep: 'Laura Gómez',
      legalRepresentative: 'Laura Gómez',
      legalRepEmail: defaultTestLegalRepEmail,
      businessLine: 'Retail',
      bankName: 'BBVA',
      bankAccountNumber: '52345678901',
      bankAccountType: 'AHORROS',
      redescuentoPct: 0.06,
      status: 'PENDING',
      onboardingStep: 'LEGAL_VALIDATION',
      attachments: {
        create: [
          { type: 'CAMARA_COMERCIO', url: '/mock-files/camara_pendiente.pdf' },
          { type: 'RUT', url: '/mock-files/rut_pendiente.pdf' },
          { type: 'DECLARACION_JURAMENTADA', url: '/mock-files/declaracion_pendiente.pdf' },
          { type: 'AUTORIZACION_CONSULTA', url: '/mock-files/autorizacion_pendiente.pdf' },
          { type: 'CEDULA_REPRESENTANTE', url: '/mock-files/cedula_pendiente.pdf' },
          { type: 'ESTADOS_FINANCIEROS', url: '/mock-files/estados_pendiente.pdf' },
          { type: 'BANK_CERTIFICATION', url: '/mock-files/certificacion_bancaria_pendiente.pdf' },
        ],
      },
    },
  });

  const fieldValidationCommerce = await prisma.commerce.create({
    data: {
      advisorOwnerId: asesorComercial.id,
      nit: '900333444-5',
      businessName: 'Comercio Aprobado S.A.S',
      city: 'Bucaramanga',
      department: 'Santander',
      legalRep: defaultTestLegalRepName,
      legalRepresentative: defaultTestLegalRepName,
      legalRepEmail: defaultTestLegalRepEmail,
      businessLine: 'Gas & Services',
      bankName: defaultTestBankName,
      bankAccountNumber: defaultTestBankAccountNumber,
      bankAccountType: defaultTestBankAccountType,
      redescuentoPct: 0.04,
      status: 'PENDING',
      onboardingStep: 'FIELD_VALIDATION',
      complianceDecision: 'APPROVED',
      complianceReviewedById: cumplimiento.id,
      complianceReviewedAt: new Date(),
      avantiStatus: 'PENDING',
      attachments: {
        create: [
          { type: 'CAMARA_COMERCIO', url: '/mock-files/camara_aprobado.pdf' },
          { type: 'RUT', url: '/mock-files/rut_aprobado.pdf' },
          { type: 'DECLARACION_JURAMENTADA', url: '/mock-files/declaracion_aprobado.pdf' },
          { type: 'AUTORIZACION_CONSULTA', url: '/mock-files/autorizacion_aprobado.pdf' },
          { type: 'CEDULA_REPRESENTANTE', url: '/mock-files/cedula_aprobado.pdf' },
          { type: 'ESTADOS_FINANCIEROS', url: '/mock-files/estados_aprobado.pdf' },
          { type: 'FOTO_FACHADA', url: '/mock-files/fachada_aprobado.jpg' },
          { type: 'BANK_CERTIFICATION', url: '/mock-files/certificacion_bancaria_aprobado.pdf' },
        ],
      },
    },
  });

  const rejectedCommerce = await prisma.commerce.create({
    data: {
      advisorOwnerId: asesorComercial.id,
      nit: '900555666-7',
      businessName: 'Comercio Rechazado S.A.S',
      city: 'Cartagena',
      department: 'Bolívar',
      legalRep: 'Ana Martínez',
      legalRepresentative: 'Ana Martínez',
      legalRepEmail: defaultTestLegalRepEmail,
      businessLine: 'Services',
      bankName: 'Davivienda',
      bankAccountNumber: '72345678901',
      bankAccountType: 'CORRIENTE',
      redescuentoPct: 0.08,
      status: 'REJECTED',
      onboardingStep: 'LEGAL_VALIDATION',
      complianceDecision: 'REJECTED',
      complianceReviewedById: cumplimiento.id,
      complianceReviewedAt: new Date(),
      rejectionReason: 'La documentación jurídica presenta inconsistencias en cámara de comercio y autorización firmada.',
      rejectedAt: new Date(),
      attachments: {
        create: [
          { type: 'CAMARA_COMERCIO', url: '/mock-files/camara_rechazado.pdf' },
          { type: 'RUT', url: '/mock-files/rut_rechazado.pdf' },
          { type: 'DECLARACION_JURAMENTADA', url: '/mock-files/declaracion_rechazado.pdf' },
          { type: 'AUTORIZACION_CONSULTA', url: '/mock-files/autorizacion_rechazado.pdf' },
          { type: 'CEDULA_REPRESENTANTE', url: '/mock-files/cedula_rechazado.pdf' },
          { type: 'ESTADOS_FINANCIEROS', url: '/mock-files/estados_rechazado.pdf' },
          { type: 'BANK_CERTIFICATION', url: '/mock-files/certificacion_bancaria_rechazado.pdf' },
        ],
      },
    },
  });

  const product = await prisma.product.create({
    data: {
      name: 'Calentador a Gas',
      requiresSerial: true,
    },
  });

  const client = await prisma.client.create({
    data: {
      cc: '1020304050',
      fullName: 'María Fernanda Ruiz',
      address: 'Cra 10 # 20-30, Bogotá',
      phone: '+57 300 123 4567',
      email: 'maria.ruiz@correo.com',
      contractAccount: 'ALC-44556677',
      creditLimit: 3500000,
    },
  });

  await prisma.sale.create({
    data: {
      commerceId: fieldValidationCommerce.id,
      clientId: client.id,
      operationCode: 'E-001',
      productId: product.id,
      saleValue: 1200000,
      installments: 12,
      serial: 'SN-ABC-001122',
      paymentStatus: 'Por pagar a comercio',
      lineItems: {
        create: [
          {
            businessLine: 'Gasodomésticos',
            description: 'Calentador a gas 10L marca demo',
            quantity: 1,
            unitValue: 1200000,
            totalValue: 1200000,
          },
        ],
      },
      evidences: {
        create: [
          {
            type: 'CLIENT_ID_DOCUMENT',
            url: '/mock-files/cliente_001.jpg',
          },
          {
            type: 'PRODUCT_DELIVERY_EVIDENCE',
            url: '/mock-files/entrega_001.jpg',
            gpsLat: 4.710989,
            gpsLong: -74.072092,
          },
        ],
      },
    },
  });

  console.log('Seeding finished.', {
    users: {
      admin,
      asesorComercial,
      avanti,
      cumplimiento,
      gestorFinanciero,
      comercio: {
        email: 'comercio.prueba@appmototool.com',
        role: 'COMERCIO',
      },
    },
    commerces: {
      pendingCommerce,
      pendingCommerceTwo,
      fieldValidationCommerce,
      managerApprovedCommerce,
      avantiRejectedCommerce,
      activatedCommerce,
      rejectedCommerce,
    },
    credentials: {
      defaultPassword: 'Appmototool2026!',
    },
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
