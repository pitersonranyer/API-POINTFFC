import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export async function isCartolaCatalog(db: Prisma.TransactionClient, catalogoId: number) {
  const [source] = await db.$queryRaw<Array<{ fornecedor: string }>>`
    SELECT fornecedor FROM FANTASY_CATALOGO_FONTE WHERE catalogoId = ${catalogoId}`;
  return !source || source.fornecedor === 'CARTOLA';
}

export async function assertCartolaCatalog(db: Prisma.TransactionClient, catalogoId: number) {
  if (!await isCartolaCatalog(db, catalogoId)) {
    throw new ConflictException('Catálogo de outro fornecedor fora do escopo do Cartola');
  }
}
