import { prisma } from '@/lib/db';

export const readPrintSpells = (campaignId: string) =>
    Promise.all([
        prisma.spell.findMany({
            where: { campaignId },
            include: { spellGroup: true },
            orderBy: [{ level: 'asc' }, { name: 'asc' }],
        }),
        prisma.spellGroup.findMany({
            where: { campaignId },
            orderBy: { name: 'asc' },
        }),
    ]);
