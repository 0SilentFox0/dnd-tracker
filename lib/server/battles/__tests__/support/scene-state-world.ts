import '@/lib/server/systems/registry';
import { memoryPipeline } from '@/lib/__tests__/helpers/pipeline-memory';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    context,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { getBattleOperation } from '@/lib/server/battles/operations/operations';
import { runBattleMutation } from '@/lib/server/battles/run-mutation';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import type { RunBattleMutationOptions } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import { withSwapRequests } from '@/systems/d20/rules/initiative/swap-state';
import { withPendingMorale } from '@/systems/morale/rules/state';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { SCENE_SLOT } from '@/systems/wfrp/rules/slots';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';
import type { BattlePlan } from '@/types/battle/plan';

export const HOMM = DEFAULT_RULES;

export const FIFTH = parseRules(initialRules({ key: 'dnd5e' }));

export const CANON = parseRules({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

export const LEGACY = parseRules({
    ...WFRP_RULES,
    edition: { preset: 'legacy' },
});

const D20_STATE = withPendingMorale(
    withSwapRequests(undefined, [{ actorId: 'mate', allyId: 'late' }]),
    {
        participantId: 'hero',
        d10Roll: 10,
        moraleResult: {
            shouldSkipTurn: false,
            hasExtraTurn: true,
            moralePositive: true,
            message: 'extra',
        },
    }
) as SystemSlot;

const WFRP_STATE: SystemSlot = SCENE_SLOT.write({ ally: true });

export const stateOf = (rules: Ruleset) =>
    rules === CANON || rules === LEGACY ? WFRP_STATE : D20_STATE;

const weapon = (id: string, type: AttackType) => ({
    id,
    name: id,
    type,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
    ...(type === AttackType.RANGED && { range: '60 ft' }),
});

export const strike = resolved({
    id: 'strike',
    trigger: { event: 'action' },
    effects: [{ kind: 'heal', amount: { formula: '1' } }],
});

export const rally = resolved({
    id: 'rally',
    trigger: { event: 'bonusAction' },
    effects: [{ kind: 'heal', amount: { formula: '1' } }],
});

export const aura = resolved({
    id: 'aura',
    trigger: { event: 'passive' },
    effects: [
        {
            kind: 'modifyStat',
            stat: 'attackBonus',
            flat: 1,
            target: 'nearbyAllies',
        },
    ],
});

export const data = (
    p: BattleParticipant,
    over: Partial<BattleParticipant['battleData']>
): BattleParticipant => ({ ...p, battleData: { ...p.battleData, ...over } });

const fighter = (
    id: string,
    position: GridPoint,
    over: Partial<BattleParticipant['basicInfo']> = {}
) => {
    const p = participant(id, { name: id, sourceId: `source-${id}`, ...over });

    return data(
        {
            ...p,
            combatStats: {
                ...p.combatStats,
                speed: 30,
                maxHp: 200,
                currentHp: 200,
            },
            abilities: {
                ...p.abilities,
                ...wfrpAbilitiesOf({
                    ...DEFAULT_CHARACTERISTICS,
                    base: { ...DEFAULT_CHARACTERISTICS.base, int: 60, wp: 60 },
                    skillAdvances: { 'language:magick': 20 },
                }),
            },
            spellcasting: {
                ...p.spellcasting,
                spellSlots: { '1': { max: 2, current: 2 } },
                knownSpells: ['s1'],
            },
        },
        {
            position,
            attacks: [
                weapon('sword', AttackType.MELEE),
                weapon('bow', AttackType.RANGED),
            ],
        }
    );
};

const foe = { side: ParticipantSide.ENEMY, controlledBy: 'dm' };

export const hero = data(
    fighter(
        'hero',
        { x: 2, y: 2 },
        { controlledBy: 'user-1', sourceType: 'character' }
    ),
    { resolvedAbilities: [strike, rally, aura] }
);

export const mate = fighter(
    'mate',
    { x: 0, y: 5 },
    { controlledBy: 'user-2', sourceType: 'unit' }
);

export const foeNear = fighter(
    'gob',
    { x: 3, y: 2 },
    { ...foe, sourceType: 'unit' }
);

export const foeFar = fighter(
    'far',
    { x: 9, y: 5 },
    { ...foe, sourceType: 'unit' }
);

const late = fighter('late', { x: 0, y: 0 }, { sourceType: 'unit' });

export const reserved = data(late, { position: undefined, reserved: true });

export const PARTY = [hero, foeNear, mate, foeFar];

export const MAP: BattleMapConfig = testMap(12, 6, {
    walls: ['7:0:e'],
    doors: { '7:1:e': { open: false } },
    terrain: {
        '2:3': { kind: 'wall', blocksSight: true, segmentId: 's0' },
        '5:4': { kind: 'difficult', zoneId: 'mire' },
    },
    wallSegments: {
        s0: { ac: 1, hp: 50, maxHp: 50, cells: ['2:3'], mods: {} },
    },
    spellZones: {
        mire: {
            casterId: 'hero',
            spellId: 'mire',
            spellName: 'Mire',
            side: 'all',
            centre: { x: 5, y: 4 },
            offsets: [{ x: 0, y: 0 }],
            triggers: {},
            sustainable: true,
            untilRound: 9,
            move: { feet: 60, by: 'free' },
        },
    },
    sensors: {
        eye: {
            casterId: 'hero',
            spellId: 'eye',
            spellName: 'Eye',
            kind: 'sight',
            eye: true,
            anchor: { cell: { x: 5, y: 3 } },
            radius: 1,
            untilRound: 9,
            move: { feet: 60, by: 'action' },
        },
    },
});

export const PLAN: BattlePlan = {
    triggers: [
        {
            id: 't',
            label: 'Storm',
            mode: 'ask',
            repeat: false,
            enabled: true,
            when: { type: 'roundStart', round: 9 },
            conditions: [],
            actions: [{ type: 'weather', weather: 'rain' }],
        },
    ],
    state: {
        fired: { t: 1 },
        pending: [
            { id: 'item', triggerId: 't', firedAt: { round: 1, seq: 1 } },
        ],
    },
};

type Mutate = RunBattleMutationOptions<unknown>['mutate'];

export interface Request {
    operation: string;
    body?: object | ((scene: BattleSceneState) => object);
    /** The request that brought the battle to this one */
    after?: Request;
    /** In place of the mutation of the operation: the same one with loaders that ask no database */
    mutate?: unknown;
    /** What an operation that has no route of its own is run with */
    outside?: Pick<RunBattleMutationOptions<unknown>, 'schema'>;
    ps?: BattleParticipant[];
    pending?: BattleParticipant[];
    map?: BattleMapConfig | null;
    linked?: true;
    scene?: Partial<BattleSceneState>;
    by?: 'user-1';
    participantId?: string;
}

/** One request through the real pipeline; what the battle holds after it */
export async function ask(
    rules: Ruleset,
    request: Request
): Promise<BattleSceneState> {
    const { operation, body = {}, mutate, by, participantId, after } = request;

    const before = after && (await ask(rules, after));

    const base = context({ participants: request.ps ?? PARTY });

    const isDM = !by;

    const pipe = memoryPipeline({
        ...base,
        isDM,
        pending: request.pending ?? [],
        scene: {
            ...base.scene,
            sceneState: stateOf(rules),
            ...before,
            ...request.scene,
        },
        meta: {
            ...base.meta,
            rules,
            plan: PLAN,
            map: request.map === undefined ? MAP : request.map,
            ...(request.linked && { mapRef: { mapId: 'm1', version: 1 } }),
        },
    });

    const params = { id: 'c1', battleId: 'b1', participantId };

    const res = await runBattleMutation(
        new Request('http://x/api', {
            method: 'POST',
            body: JSON.stringify(
                typeof body === 'function' ? body(pipe.state.scene) : body
            ),
        }),
        {
            ...(request.outside ??
                (await getBattleOperation(operation, params))),
            params,
            operation,
            ...(mutate ? { mutate: mutate as Mutate } : {}),
        },
        {
            ...pipe.deps,
            getUserId: async () => by ?? 'dm',
            rng: () => 0.4,
        }
    );

    if (res.status !== 200)
        throw new Error(`${operation}: ${res.status} ${await res.text()}`);

    if (pipe.order.length === 0) throw new Error(`${operation}: saved nothing`);

    return pipe.state.scene;
}
