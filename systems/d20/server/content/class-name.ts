import { nameTaken, prisma } from '@/lib/server/systems/kit';

export const classNameTaken = (
    campaignId: string,
    name: string,
    exceptId?: string
): Promise<boolean> =>
    nameTaken(
        (where) => prisma.gameClass.findFirst({ where, select: { id: true } }),
        campaignId,
        name,
        exceptId
    );
