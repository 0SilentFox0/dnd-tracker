import { prisma } from '@/lib/db';
import {
    ComponentFlagsSchema,
    readStoredIngredients,
} from '@/lib/schemas/content/spell-ingredients';
import type { Spell } from '@/types/content/spells';

export async function readPrintSpells(campaignId: string): Promise<Spell[]> {
    const rows = await prisma.spell.findMany({
        where: { campaignId },
        include: { spellGroup: true },
        orderBy: [{ level: 'asc' }, { name: 'asc' }],
    });

    return rows.map(({ executionMode: _mode, casting: _casting, lists: _lists, ...row }) => ({
        ...row,
        ingredients: readStoredIngredients(row.ingredients),
        componentFlags:
            ComponentFlagsSchema.safeParse(row.componentFlags).data ?? null,
    }));
}
