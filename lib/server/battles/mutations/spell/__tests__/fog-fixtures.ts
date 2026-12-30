import type { Spell } from '@prisma/client';

import '@/lib/server/systems/registry';
import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import {
    context,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, FogState } from '@/types/battle/grid';

export const D20 = parseRules(initialRules({ key: 'dnd5e' }));

const VISION = 3;

export const FOG: FogState = {
    mode: 'vision',
    revealed: [],
    visionRadius: VISION,
};

export const MAP: BattleMapConfig = {
    cols: 30,
    rows: 10,
    background: null,
    opacity: 0.3,
};

const FULL_HP = 20;

export const row = (over: Record<string, unknown> = {}) =>
    ({
        id: 's1',
        campaignId: 'c1',
        name: 'Bolt',
        level: 0,
        groupId: null,
        icon: null,
        dice: 1,
        dieSides: 6,
        cost: 'action',
        casting: { magic: { cn: 0, kind: 'arcane', overcast: null } },
        targeting: { kind: 'enemy' },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'fire',
            },
        ],
        raceModifiers: [],
        ...over,
    }) as unknown as Spell;

export const area = (over: Record<string, unknown> = {}) =>
    row({
        targeting: { kind: 'area', side: 'enemy', maxTargets: 3, ...over },
    });

export const at = (
    p: BattleParticipant,
    x: number,
    y = 2
): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y } },
});

export const withEffect = (
    p: BattleParticipant,
    effect: Parameters<typeof makeEffect>[1]
): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [makeEffect('fx', effect)],
    },
});

export const VEIL = { effects: [{ type: 'invisible', value: 0 }] } as never;

export const fallen = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    combatStats: {
        ...p.combatStats,
        currentHp: 0,
        status: CombatStatus.UNCONSCIOUS,
    },
});

export const casterOf = (rules: Ruleset): BattleParticipant => {
    const p = participant(
        'hero',
        { controlledBy: 'user-1' },
        { spellcasting: { spellSlots: {}, knownSpells: ['s1'] } }
    );

    return rules === WFRP_RULES
        ? {
              ...p,
              abilities: {
                  ...p.abilities,
                  ...wfrpAbilitiesOf({
                      ...DEFAULT_CHARACTERISTICS,
                      base: { ...DEFAULT_CHARACTERISTICS.base, int: 60 },
                      skillAdvances: { 'language:magick': 20 },
                  }),
              },
          }
        : p;
};

export const foe = (id: string) =>
    participant(id, { side: ParticipantSide.ENEMY, controlledBy: 'dm' });

export const near = at(foe('near'), 3);

export const far = at(foe('far'), 20);

export const further = at(foe('further'), 22);

export type Over = Partial<BattleMutationContext> & {
    map?: BattleMapConfig | null;
    fog?: FogState;
};

export const contextOf = (
    rules: Ruleset,
    participants: BattleParticipant[],
    { map = MAP, fog = FOG, ...over }: Over = {}
): BattleMutationContext => {
    const ctx = context({ participants, rng: () => 0.5, ...over });

    return {
        ...ctx,
        meta: {
            ...ctx.meta,
            rules,
            map,
            mapState: { removedEdges: [], doors: {}, fog },
        },
    };
};

/** What else than the fog hides an enemy as far as `far` from the party */
export const UNLIT: [string, Over][] = [
    [
        'the dark',
        {
            fog: { ...FOG, mode: 'off' },
            map: { ...MAP, ambientLight: 'darkness' },
        },
    ],
    ['a maze', { map: mazeMap({ exit: { x: 0, y: 0 } }, MAP.cols, MAP.rows) }],
];

export const mutation = (spell: Spell) =>
    serverSpellMutation({
        loadSpell: async () => spell,
        loadPool: async () => ({ units: [], races: [] }),
    });

export const request = (rules: Ruleset, body: Record<string, unknown>) =>
    ({
        casterId: 'hero',
        spellId: 's1',
        targetIds: [],
        diceRolls: [4],
        ...(rules === WFRP_RULES && { castRoll: 12 }),
        ...body,
    }) as never;

export const cast = (
    rules: Ruleset,
    spell: Spell,
    participants: BattleParticipant[],
    body: Record<string, unknown>,
    over?: Over
) =>
    mutation(spell)(contextOf(rules, participants, over), request(rules, body));

export const answer = (run: Promise<unknown>) =>
    run.then(
        () => 'accepted',
        (e: { code?: string; message?: string; params?: unknown }) => ({
            code: e.code,
            message: e.message,
            params: e.params,
        })
    );

export const UNKNOWN = {
    code: 'invalid_target',
    message: 'battleActions.spell.target.targetMissing',
    params: undefined,
};

export const hurt = (out: { participants: BattleParticipant[] }) =>
    out.participants
        .filter((p) => p.combatStats.currentHp < FULL_HP)
        .map((p) => p.basicInfo.id);
