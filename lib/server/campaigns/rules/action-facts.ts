import 'server-only';
import { prisma } from '@/lib/db';
import { campaignAbilities } from '@/lib/server/campaigns/rules/campaign-abilities';
import { readAbilities } from '@/lib/utils/abilities/read';
import type { Ability } from '@/lib/utils/abilities/schema';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { ActionFacts } from '@/types/campaign/campaigns';

/** Effects nest, so the whole ability is walked */
const hasNode = (
    node: unknown,
    test: (record: Record<string, unknown>) => boolean
): boolean => {
    if (Array.isArray(node)) return node.some((item) => hasNode(item, test));

    return (
        isRecord(node) &&
        (test(node) || Object.values(node).some((v) => hasNode(v, test)))
    );
};

const changes = (stat: string) => (node: Record<string, unknown>) =>
    node.kind === 'modifyStat' && node.stat === stat;

export async function readActionFacts(
    campaignId: string
): Promise<ActionFacts> {
    const [owned, units, multiUnits, bonusSpells] = await Promise.all([
        campaignAbilities(campaignId),
        prisma.unit.findMany({
            where: { campaignId },
            select: { id: true, abilities: true },
        }),
        prisma.unit.count({ where: { campaignId, multiattack: { gt: 1 } } }),
        prisma.spell.count({ where: { campaignId, cost: 'bonusAction' } }),
    ]);

    const abilities: Ability[] = [
        ...owned.map((o) => o.ability),
        ...units.flatMap((u) => readAbilities('unit', u).abilities),
    ];

    const some = (test: (node: Record<string, unknown>) => boolean) =>
        abilities.some((a) => hasNode(a.effects, test));

    return {
        multiattack: multiUnits > 0 || some(changes('attacksPerAction')),
        bonusContent:
            bonusSpells > 0 ||
            abilities.some((a) => a.trigger.event === 'bonusAction'),
        extraActions:
            some((n) => n.kind === 'grantAction') ||
            some(changes('actionsPerTurn')),
    };
}
