import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Start seeding ...');

  const defaultInternalPassword = await hash('Appmototool2026!', 10);

  await prisma.saleEvidence.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.commerceAttachment.deleteMany();
  await prisma.commerce.deleteMany();
  await prisma.product.deleteMany();
  await prisma.client.deleteMany();
  await prisma.user.deleteMany();

  const admin = await prisma.user.create({
    data: {
      email: 'diego.direccion@appmototool.com',
      name: 'Diego Andrés',
      role: 'ADMIN',
      password: defaultInternalPassword,
      active: true,
    },
  });

  const gestor = await prisma.user.create({
    data: {
      email: 'paola.comercial@appmototool.com',
      name: 'Paola',
      role: 'GESTOR_VANTI',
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

  const pendingCommerce = await prisma.commerce.create({
    data: {
      nit: '900111222-3',
      businessName: 'Comercio Pendiente S.A.S',
      legalRep: 'Laura Gómez',
      businessLine: 'Retail',
      redescuentoPct: 0.06,
      status: 'PENDING',
      onboardingStep: 'DOCS_UPLOADED',
      attachments: {
        create: [
          { type: 'RUT', url: '/mock-files/RUT_pendiente.pdf' },
          { type: 'CCB', url: '/mock-files/CCB_pendiente.pdf' },
        ],
      },
    },
  });

  const approvedCommerce = await prisma.commerce.create({
    data: {
      nit: '900333444-5',
      businessName: 'Comercio Aprobado S.A.S',
      legalRep: 'Carlos Pérez',
      businessLine: 'Gas & Services',
      redescuentoPct: 0.04,
      status: 'APPROVED',
      onboardingStep: 'MANAGER_APPROVED',
      attachments: {
        create: [
          { type: 'RUT', url: '/mock-files/RUT_aprobado.pdf' },
          { type: 'CCB', url: '/mock-files/CCB_aprobado.pdf' },
          { type: 'FINANCIAL_STATES', url: '/mock-files/EEFF_aprobado.pdf' },
          { type: 'FACADE_PHOTO', url: '/mock-files/Fachada_aprobado.jpg' },
        ],
      },
    },
  });

  const rejectedCommerce = await prisma.commerce.create({
    data: {
      nit: '900555666-7',
      businessName: 'Comercio Rechazado S.A.S',
      legalRep: 'Ana Martínez',
      businessLine: 'Services',
      redescuentoPct: 0.08,
      status: 'REJECTED',
      onboardingStep: 'DOCS_UPLOADED',
      attachments: {
        create: [
          { type: 'RUT', url: '/mock-files/RUT_rechazado.pdf' },
          { type: 'CCB', url: '/mock-files/CCB_rechazado.pdf' },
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
      creditLimit: 3500000,
    },
  });

  await prisma.sale.create({
    data: {
      commerceId: approvedCommerce.id,
      clientId: client.id,
      productId: product.id,
      saleValue: 1200000,
      installments: 12,
      serial: 'SN-ABC-001122',
      evidences: {
        create: [
          {
            type: 'CLIENT_PHOTO',
            url: '/mock-files/cliente_001.jpg',
          },
          {
            type: 'PRODUCT_DELIVERY_PHOTO',
            url: '/mock-files/entrega_001.jpg',
            gpsLat: 4.710989,
            gpsLong: -74.072092,
          },
        ],
      },
    },
  });

  console.log('Seeding finished.', {
    users: { admin, cumplimiento, gestor },
    commerces: { pendingCommerce, approvedCommerce, rejectedCommerce },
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
