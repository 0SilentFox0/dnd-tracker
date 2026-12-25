import type { Spell } from '@prisma/client';

import { prisma } from '@/lib/db';

/**
 * Spells of one mutation in one statement: `ids` whole, and of `answers` (what the fighters know)
 * only those that can answer an attack or a cast.
 */
export async function loadSpellsFromDb(
    campaignId: string,
    ids: string[],
    answers: string[] = []
): Promise<Spell[]> {
    const wanted = [
        ...(ids.length ? [{ id: { in: ids } }] : []),
        ...(answers.length
            ? [
                  {
                      id: { in: answers },
                      OR: [
                          { cost: 'reaction' },
                          {
                              spellEffects: {
                                  array_contains: [{ kind: 'interruptCast' }],
                              },
                          },
                      ],
                  },
              ]
            : []),
    ];

    return wanted.length
        ? prisma.spell.findMany({ where: { campaignId, OR: wanted } })
        : [];
}
