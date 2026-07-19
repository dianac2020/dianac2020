import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { formatRedescuentoPercent } from "@/lib/commerce-flow";
import { PublicContractSigning } from "@/components/contracts/public-contract-signing";

export default async function ContractSignPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const commerce = await prisma.commerce.findFirst({
    where: {
      contractSignatureLinkToken: token,
    },
    select: {
      businessName: true,
      nit: true,
      legalRep: true,
      legalRepresentative: true,
      legalRepEmail: true,
      redescuentoPct: true,
      contractSignatureStatus: true,
      contractSignedAt: true,
      contractSignedIp: true,
      contractTermsAcceptedAt: true,
    },
  });

  if (!commerce) {
    notFound();
  }

  return (
    <PublicContractSigning
      linkToken={token}
      businessName={commerce.businessName}
      nit={commerce.nit}
      legalRep={commerce.legalRepresentative?.trim() || commerce.legalRep}
      legalRepEmail={commerce.legalRepEmail ?? null}
      redescuentoLabel={formatRedescuentoPercent(Number(commerce.redescuentoPct))}
      signatureStatus={commerce.contractSignatureStatus}
      signedAt={commerce.contractSignedAt?.toISOString() ?? null}
      signedIp={commerce.contractSignedIp ?? null}
      termsAcceptedAt={commerce.contractTermsAcceptedAt?.toISOString() ?? null}
    />
  );
}
