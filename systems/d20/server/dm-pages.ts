import 'server-only';
import { prisma } from '@/lib/server/systems/kit';
import type { SystemDmPageResolver } from '@/lib/server/systems/types';
import { toBackgroundData } from '@/systems/d20/rules/backgrounds/row';
import { toGameClassEditData } from '@/systems/d20/rules/classes/row';

const listOrEdit =
    (
        load: (where: {
            id: string;
            campaignId: string;
        }) => Promise<{ id: string } | null>
    ): SystemDmPageResolver =>
    async ({ campaignId, rest }) => {
        if (rest.length === 0) return { view: { type: 'list' } };

        if (rest.length > 1) return null;

        const data = await load({ id: rest[0], campaignId });

        return data && { view: { type: 'edit', id: data.id }, data };
    };

export const classesDmPage = listOrEdit(async (where) => {
    const row = await prisma.gameClass.findFirst({ where });

    return row && toGameClassEditData(row);
});

export const backgroundsDmPage = listOrEdit(async (where) => {
    const row = await prisma.background.findFirst({ where });

    return row && toBackgroundData(row);
});
