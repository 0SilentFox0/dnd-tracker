// Fighters of the d20-like bases: pack content mixed with made-up abilities that touch the action economy
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
    buildCreature,
    buildHero,
    heroSheet,
    type Pack,
    pick,
    spellsOf,
    storeSpells,
} from '../magic-layers-parity/world';

import { AttackType, EffectMarker, ParticipantSide } from '@/lib/constants/battle';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import type { AnyEffect } from '@/lib/utils/abilities/schema/effects/effects';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant/sources/from-unit';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility, Trigger } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const SWORD: BattleAttack = {
    id: 'sword',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 7,
    damageDice: '1d6',
    damageType: 'slashing',
    traits: ['light'],
};

const DAGGER: BattleAttack = {
    ...SWORD,
    id: 'dagger',
    name: 'Dagger',
    damageDice: '1d4',
    hand: 'off',
};

const BOW: BattleAttack = {
    id: 'bow',
    name: 'Bow',
    type: AttackType.RANGED,
    attackBonus: 6,
    damageDice: '1d6',
    damageType: 'piercing',
};

const made = (
    id: string,
    trigger: Trigger,
    effects: object[],
    extra: object = {}
): ResolvedAbility =>
    resolved(
        { id, trigger, effects: effects as AnyEffect[], ...extra },
        { id }
    );

const condition = (name: string, extra: object = {}) => ({
    kind: 'applyCondition',
    condition: name,
    duration: { rounds: 2 },
    ...extra,
});

const ACT = { event: 'action' } as const;

const BONUS = { event: 'bonusAction' } as const;

const PASSIVE = { event: 'passive' } as const;

const grant = (id: string, over: object, trigger: Trigger = BONUS) =>
    made(id, trigger, [{ kind: 'grantAction', target: 'self', ...over }]);

const stat = (id: string, name: string, flat: number) =>
    made(id, PASSIVE, [{ kind: 'modifyStat', stat: name, flat }]);

/** What any fighter may be given */
export const COMMON: ResolvedAbility[] = [
    grant('surge', { extraActions: 2 }),
    grant('surge-act', { extraActions: 1 }, ACT),
    grant('refresh', { refreshAction: true }),
    grant('second-wind', {
        refreshBonusAction: true,
        refreshReaction: true,
    }),
    grant('dashing', { extraActions: 1, only: ['attack1', 'dash'] }),
    stat('quick', 'actionsPerTurn', 1),
    stat('quicker', 'actionsPerTurn', 2),
    stat('extra-attack', 'attacksPerAction', 1),
    made('stun', ACT, [condition(EffectMarker.SKIP_ACTION)]),
    made('slow', BONUS, [condition(EffectMarker.ACTION_OR_BONUS)]),
    made('wither', BONUS, [condition(EffectMarker.NO_BONUS_ACTION)]),
    made('daze', BONUS, [condition(EffectMarker.NO_REACTION)]),
    made('stance', BONUS, [
        condition(EffectMarker.NO_FREE_ATTACKS, {
            target: 'self',
            endsOn: ['ownAction'],
        }),
    ]),
    made('dive', ACT, [
        { kind: 'maneuver', maneuver: 'dive', percentOfAttack: 100 },
    ]),
    made('again', BONUS, [{ kind: 'extraTurn', target: 'self' }]),
    made(
        'riposte',
        { event: 'hit', role: 'target' },
        [{ kind: 'strikeBack', usesReaction: true }]
    ),
    made('ripostes', PASSIVE, [
        { kind: 'flag', flag: 'extraRetaliations', count: 2 },
    ]),
    made(
        'idle',
        { event: 'turnEnd' },
        [
            condition(EffectMarker.NO_FREE_ATTACKS, {
                target: 'self',
                endsOn: ['ownAction'],
            }),
        ],
        { condition: { type: 'freeTurn', unspent: true } }
    ),
    made('rage', BONUS, [
        {
            kind: 'berserk',
            damageBonusPercent: 20,
            duration: { rounds: 1 },
            target: 'self',
        },
    ]),
    made('parry-back', { event: 'reaction', on: 'hitAgainst' }, [
        {
            kind: 'applyCondition',
            condition: EffectMarker.NO_FREE_ATTACKS,
            duration: { rounds: 1 },
            target: 'self',
        },
    ]),
    made(
        'dread',
        { event: 'turnStart' },
        [{ kind: 'forcedAction', action: 'halt', target: 'self' }],
        { chance: 25 }
    ),
    made(
        'panic',
        { event: 'turnStart' },
        [
            {
                kind: 'forcedAction',
                action: 'flee',
                spendReaction: true,
                target: 'self',
            },
        ],
        { chance: 15 }
    ),
    made('lash', ACT, [{ kind: 'flag', flag: 'noRetaliation' }], {
        limits: { legendaryCost: 1 },
    }),
    made('roar', BONUS, [condition(EffectMarker.NO_REACTION)], {
        limits: { legendaryCost: 2 },
    }),
];

const TOUCHES_ECONOMY =
    /"(grantAction|extraTurn|strikeBack|maneuver|forcedAction|berserk)"|actionsPerTurn|attacksPerAction|action_or_bonus|skip_action|no_bonus_action|no_reaction|ownAction|freeTurn/;

const packRead = new Map<Pack, ResolvedAbility[]>();

/** The abilities of the pack's own rows that spend, grant or take actions */
function packAbilities(pack: Pack): ResolvedAbility[] {
    const known = packRead.get(pack);

    if (known) return known;

    const found = new Map<string, ResolvedAbility>();

    const walk = (node: unknown): void => {
        if (!node || typeof node !== 'object') return;

        const row = node as Record<string, unknown>;

        if (
            row.trigger &&
            Array.isArray(row.effects) &&
            TOUCHES_ECONOMY.test(JSON.stringify(row))
        ) {
            const id = `pack-${found.size}`;

            found.set(
                JSON.stringify([row.trigger, row.effects]),
                resolved(
                    { ...(row as unknown as ResolvedAbility), id },
                    { id }
                )
            );

            return;
        }

        Object.values(row).forEach(walk);
    };

    for (const name of ['skills', 'units', 'feats', 'classes', 'artifacts'])
        try {
            walk(
                JSON.parse(
                    readFileSync(
                        join(
                            process.cwd(),
                            'data/templates',
                            pack,
                            `${name}.json`
                        ),
                        'utf8'
                    )
                )
            );
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        }

    const list = [...found.values()];

    packRead.set(pack, list);

    return list;
}

type UnitRow = { name: string; legendaryActions?: number };

const units = new Map<Pack, UnitRow[]>();

const unitsOf = (pack: Pack): UnitRow[] => {
    const read =
        units.get(pack) ??
        (JSON.parse(
            readFileSync(
                join(process.cwd(), 'data/templates', pack, 'units.json'),
                'utf8'
            )
        ) as UnitRow[]);

    units.set(pack, read);

    return read;
};

async function packCreature(
    pack: Pack,
    rules: Ruleset,
    rng: Rng
): Promise<BattleParticipant> {
    const rows = unitsOf(pack);

    const legendary = rows.filter((u) => u.legendaryActions);

    const row = pick(legendary.length && rng() < 0.4 ? legendary : rows, rng);

    return createBattleParticipantFromUnit(
        {
            ...row,
            id: row.name,
            campaignId: 'c1',
            raceId: null,
            knownSpells: [],
            avatar: null,
        } as never,
        'b1',
        ParticipantSide.ENEMY,
        1,
        undefined,
        rules
    );
}

/** A bonus action spell and a long one on top of the ones the seed picked */
function moreSpells(pack: Pack, rng: Rng): string[] {
    const bonus = spellsOf(pack).filter(
        (s) => s.cost === 'bonusAction' && s.level <= 3
    );

    const reaction = spellsOf(pack).filter((s) => s.cost === 'reaction');

    return [bonus, reaction].flatMap((list) =>
        list.length ? [pick(list, rng).id] : []
    );
}

function armed(
    p: BattleParticipant,
    id: string,
    pack: Pack,
    rng: Rng
): BattleParticipant {
    const fromPack = packAbilities(pack);

    const abilities = [
        ...Array.from({ length: 4 }, () => pick(COMMON, rng)),
        ...(fromPack.length
            ? Array.from({ length: 2 }, () => pick(fromPack, rng))
            : []),
    ];

    const unique = new Map(
        [...p.battleData.resolvedAbilities, ...abilities].map((a) => [a.key, a])
    );

    return {
        ...p,
        basicInfo: { ...p.basicInfo, id, name: id, controlledBy: 'dm' },
        combatStats: {
            ...p.combatStats,
            maxHp: p.combatStats.maxHp + 60,
            currentHp: p.combatStats.currentHp + 60,
        },
        battleData: {
            ...p.battleData,
            attacks:
                rng() < 0.6 ? [SWORD, DAGGER, BOW] : [SWORD, BOW],
            resolvedAbilities: [...unique.values()],
            ...(rng() < 0.3 && {
                legendary: {
                    actions: 3,
                    actionsLeft: 3,
                    resist: 1,
                    resistLeft: 1,
                },
            }),
        },
    };
}

/** Two heroes against a hero-like enemy, a made-up beast and a unit of the pack */
export const d20Setup = (
    name: string,
    pack: Pack,
    rules: () => Ruleset
) => ({
    name,
    die: 20,
    rules,
    store: () => storeSpells(pack),
    spells: () => spellsOf(pack),
    fighters: (rng: Rng) => fighters(pack, rules(), rng),
});

export async function fighters(
    pack: Pack,
    rules: Ruleset,
    rng: Rng
): Promise<BattleParticipant[]> {
    const sides = [
        ['ada', ParticipantSide.ALLY],
        ['bo', ParticipantSide.ALLY],
        ['cy', ParticipantSide.ENEMY],
    ] as const;

    const heroes = await Promise.all(
        sides.map(([id, side]) => {
            const sheet = heroSheet(id, side, pack, rng);

            sheet.row.knownSpells = [
                ...(sheet.row.knownSpells as string[]),
                ...moreSpells(pack, rng),
            ];

            return buildHero(sheet, rules);
        })
    );

    const imp = await buildCreature('imp', pack, rules, rng);

    const beast = await packCreature(pack, rules, rng);

    return [...heroes, imp, beast].map((p, i) =>
        armed(p, ['ada', 'bo', 'cy', 'imp', 'ogre'][i], pack, rng)
    );
}
