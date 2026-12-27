// The Warhammer table: its pack's heroes and units, and the mutations that spend an action on their own
import { spellStore } from '../magic-layers-parity/db';
import { pick } from '../magic-layers-parity/world';
import { COMMON } from './kit';
import {
    abilityOf,
    castOf,
    foesOf,
    type Move,
    offTurnReaction,
    type Play,
    strike,
    walk,
    zone,
} from './moves';
import type { SystemSetup } from './random';

import { mutateSystemOperation } from '@/lib/server/battles/operations/system-operations';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import type { AnyEffect } from '@/lib/utils/abilities/schema/effects/effects';
import type { Rng } from '@/lib/utils/common/rng';
import {
    fighter,
    MAGE,
    SWORD,
    unit,
} from '@/systems/wfrp/__tests__/golden/fighters';
import { grimRules, PACK } from '@/systems/wfrp/__tests__/golden/grim-pack';
import { DEFENSIVE_SKILLS } from '@/systems/wfrp/rules/combat/defensive';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import {
    magicState,
    withMagicState,
} from '@/systems/wfrpmagic/rules/state';
import type { BattleParticipant } from '@/types/battle';

const idOf = (p: BattleParticipant) => p.basicInfo.id;

const talent = (name: string) =>
    resolved(
        {
            id: name,
            trigger: { event: 'passive' },
            effects: [{ kind: 'wfrpTalent', talent: name } as AnyEffect],
        },
        { id: name }
    );

function armed(p: BattleParticipant, rng: Rng): BattleParticipant {
    const abilities = [
        ...p.battleData.resolvedAbilities,
        talent('distract'),
        talent('inFighter'),
        ...(rng() < 0.4 ? [talent('flee')] : []),
        ...Array.from({ length: 4 }, () => pick(COMMON, rng)),
    ];

    return {
        ...p,
        basicInfo: { ...p.basicInfo, controlledBy: 'dm' },
        combatStats: {
            ...p.combatStats,
            maxHp: p.combatStats.maxHp + 40,
            currentHp: p.combatStats.currentHp + 40,
        },
        battleData: {
            ...p.battleData,
            resolvedAbilities: [
                ...new Map(abilities.map((a) => [a.key, a])).values(),
            ],
        },
    };
}

async function fighters(rng: Rng): Promise<BattleParticipant[]> {
    const skills = (own: Record<string, number> = {}) => ({
        ...own,
        athletics: 10,
        dodge: 10,
        intimidate: 15,
        performance: 5,
    });

    const built = await Promise.all([
        fighter('canon5e', 'ada', { ...SWORD, skills: skills(SWORD.skills) }),
        fighter('canon5e', 'bo', { ...MAGE, skills: skills(MAGE.skills) }),
        fighter('canon5e', 'cy', {
            base: { bs: 45, s: 35 },
            skills: skills({ 'ranged:bow': 10, 'language:magick': 10 }),
            equipped: { range_weapon: 'longbow', weapon: 'arming-sword' },
        }),
        unit('canon5e', 'imp', 'Scarred Brute'),
        unit('canon5e', 'ogre', 'Scrap Raider'),
    ]);

    return built.map((p) => armed(p, rng));
}

type Body = (
    play: Play,
    actor: BattleParticipant,
    foe: BattleParticipant
) => object | null;

const operation = (name: string, body: Body): Move => {
    return (play, actor) => {
        const foes = foesOf(play, actor);

        if (!foes.length) return null;

        const sent = body(play, actor, pick(foes, play.decide));

        if (!sent) return null;

        return () =>
            play.table.apply(`${name} ${idOf(actor)}`, (c) =>
                mutateSystemOperation(name, 'unsupported')(c, {
                    participantId: idOf(actor),
                    ...sent,
                })
            );
    };
};

const rolled = { serverRoll: true };

const OPERATIONS: [Move, number][] = [
    [operation('aim', (_, __, foe) => ({ targetId: idOf(foe) })), 6],
    [
        operation('defensive', ({ decide }) => ({
            skill: pick(DEFENSIVE_SKILLS, decide),
        })),
        4,
    ],
    [operation('disengage', () => rolled), 6],
    [
        operation('grapple', ({ table, decide }, actor, foe) => {
            if (!wfrpState(actor).grapple && decide() < 0.7)
                table.edit(idOf(actor), (p) =>
                    withWfrpState(p, {
                        grapple: { with: idOf(foe), holder: true },
                    })
                );

            return {
                choice: pick(['damage', 'entangle', 'free'], decide),
                ...rolled,
            };
        }),
        6,
    ],
    [
        operation('movement', ({ decide }, _, foe) => {
            const kind = pick(['run', 'sprint', 'charge'], decide);

            return {
                kind,
                ...rolled,
                ...(kind === 'charge' && { targetId: idOf(foe) }),
            };
        }),
        7,
    ],
    [
        operation('talent-action', ({ decide }, _, foe) => ({
            talent: pick(['distract', 'inFighter'], decide),
            targetId: idOf(foe),
            ...rolled,
        })),
        7,
    ],
    [operation('channel', () => rolled), 5],
    [
        operation('dispel', ({ table, decide }) => ({
            targetId: idOf(pick(table.ctx.participants, decide)),
            mode: 'persistent',
            ...rolled,
        })),
        7,
    ],
    [
        operation('sustain-zone', (_, actor) => ({
            zoneId: `zone-${idOf(actor)}`,
            ...rolled,
        })),
        4,
    ],
    [
        operation('intimidate', (_, __, foe) => ({
            targetId: idOf(foe),
            ...rolled,
        })),
        6,
    ],
];

/** Holds, held spells: what a few attacks and casts would have left */
function prepare({ table, decide }: Play) {
    const bearer = pick(table.ctx.participants, decide);

    if (!magicState(bearer).held?.length && decide() < 0.3)
        table.edit(idOf(bearer), (p) =>
            withMagicState(p, {
                held: [
                    { castId: `held-${idOf(p)}`, spellName: 'Ward', cn: 4 },
                ],
            })
        );
}

export const WFRP_SETUP: SystemSetup = {
    name: 'wfrp',
    seeds: 200,
    die: 100,
    rules: () => grimRules('canon5e'),
    fighters,
    store: () => {
        spellStore.clear();

        for (const row of PACK.spells) spellStore.set(row.id, { ...row, campaignId: 'c1' } as never);
    },
    spells: () => PACK.spells as never,
    prepare,
    moves: [
        ...OPERATIONS,
        [strike(false), 10],
        [castOf(), 8],
        [offTurnReaction, 1],
        [abilityOf('action'), 6],
        [abilityOf('bonusAction'), 12],
        [walk, 6],
        [zone, 2],
    ],
};
