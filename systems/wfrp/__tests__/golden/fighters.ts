import type { Arena } from './arena';
import { grimRules, packUnit } from './grim-pack';
import { type Edition, heroParticipant } from './heroes';

import { ParticipantSide } from '@/lib/constants/battle';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant/from-unit';
import { unsafeCast } from '@/lib/utils/common/cast';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import type { GridPoint } from '@/types/battle-grid';

const { ALLY, ENEMY } = ParticipantSide;

export interface Fighter {
    base?: Record<string, number>;
    skills?: Record<string, number>;
    talents?: string[];
    equipped?: Record<string, string>;
    spells?: string[];
    side?: ParticipantSide;
}

export async function fighter(edition: Edition, id: string, f: Fighter = {}) {
    const p = await heroParticipant(
        grimRules(edition),
        {
            id,
            name: id,
            race: 'Lowlander',
            characteristics: {
                ...DEFAULT_CHARACTERISTICS,
                base: { ...DEFAULT_CHARACTERISTICS.base, ...f.base },
                skillAdvances: f.skills ?? {},
                talents: Object.fromEntries(
                    (f.talents ?? []).map((name) => [name, 1])
                ),
            },
            knownSpells: f.spells ?? [],
            inventory: { equipped: f.equipped ?? {} },
        },
        f.side ?? ALLY
    );

    return { ...p, basicInfo: { ...p.basicInfo, id } };
}

export async function unit(
    edition: Edition,
    id: string,
    source: string | ReturnType<typeof packUnit>,
    { side = ENEMY, at }: { side?: ParticipantSide; at?: GridPoint } = {}
) {
    const row = typeof source === 'string' ? packUnit(source) : source;

    const p = await createBattleParticipantFromUnit(
        unsafeCast({ ...row, id: row.name }),
        'b1',
        side,
        1,
        {},
        grimRules(edition)
    );

    return {
        ...p,
        basicInfo: { ...p.basicInfo, id },
        battleData: {
            ...p.battleData,
            ...(at && { position: at }),
        },
    };
}

export const MAGE: Fighter = {
    base: { int: 55, wp: 50, t: 35 },
    skills: { 'language:magick': 20, 'channelling:magic': 20 },
    talents: ['Steadied Weave'],
    equipped: { weapon: 'cudgel' },
    spells: ['Ember Dart', 'Pyre Lance', 'Ward Shell', 'Spark Flick'],
};

export const SWORD: Fighter = {
    base: { ws: 50, s: 40, t: 40 },
    skills: { 'melee:basic': 15, dodge: 10 },
    equipped: { weapon: 'arming-sword', armor: 'chain-hauberk' },
};

export const NO_FORTUNE = { base: SWORD.base, skills: SWORD.skills };

export const attackId = (arena: Arena, id: string, type = 'melee') =>
    arena
        .of(id)
        .battleData.attacks!.find((a) => a.type === type && a.id !== 'unarmed')!
        .id;

/** The rest of the round: the others do nothing */
export const nextRound = async (arena: Arena) => {
    for (const _ of arena.ctx.participants) await arena.endTurn();
};
