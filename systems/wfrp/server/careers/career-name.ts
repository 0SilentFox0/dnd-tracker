import 'server-only';
import { nameTaken } from '@/lib/server/content/name-taken';
import { prisma } from '@/lib/server/systems/kit';

export function careerNameTaken(
    campaignId: string,
    name: string,
    exceptId?: string
): Promise<boolean> {
    return nameTaken(
        (where) => prisma.career.findFirst({ where, select: { id: true } }),
        campaignId,
        name,
        exceptId
    );
}
