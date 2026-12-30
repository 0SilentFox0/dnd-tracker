import type { Spell } from '@prisma/client';

import {
    aura,
    CANON,
    data,
    FIFTH,
    foeNear,
    hero,
    HOMM,
    MAP,
    mate,
    PARTY,
    rally,
    type Request,
    reserved,
    strike,
} from './scene-state-world';

import { createAddParticipantMutation } from '@/lib/server/battles/mutations/add-participant/add-participant-mutation';
import { serverAttackMutation } from '@/lib/server/battles/mutations/attack/attack-default';
import { serverCounterWindowMutation } from '@/lib/server/battles/mutations/counter-window/counter-window-default';
import {
    reassignControllerMutation,
    reassignControllerSchema,
} from '@/lib/server/battles/mutations/reassign-controller/reassign-controller-mutation';
import { createRefreshSourcesMutation } from '@/lib/server/battles/mutations/refresh-sources/refresh-sources-mutation';
import type { SpellLoaders } from '@/lib/server/battles/mutations/spell/cast-types';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';
import { createSwapGearMutation } from '@/lib/server/battles/mutations/swap-gear/swap-gear-mutation';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { counterPendingOf } from '@/lib/utils/battle/counter/pending';
import { mazeOf } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { createCritChoiceMutation } from '@/systems/d20/server/battle/crit-choice-mutation';
import { applyWfrpCondition } from '@/systems/wfrp/rules/conditions/apply';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import { createFateReactionMutation } from '@/systems/wfrp/server/battle/fate-reaction-mutation';
import { withMagicState } from '@/systems/wfrpmagic/rules/state';
import { withPsychologyState } from '@/systems/wfrppsychology/rules/state';
import type { BattleParticipant } from '@/types/battle';

export interface Row extends Request {
    does: string;
    /** Default: every system */
    in?: Ruleset[];
}

const D20 = [HOMM, FIFTH];

const { walls: _walls, ...bare } = MAP;

const MAZE = {
    ...bare,
    doors: undefined,
    terrain: undefined,
    wallSegments: undefined,
    spellZones: undefined,
    sensors: undefined,
    maze: mazeOf({ exit: { x: 11, y: 5 } }),
};

const row = { id: 'x', campaignId: 'c1' } as never;

const loaders = {
    loadCharacter: async () => row,
    loadUnit: async () => row,
    loadRace: async () => null,
    fromCharacter: async () => hero,
    fromUnit: async () => ({
        ...reserved,
        basicInfo: { ...reserved.basicInfo, id: 'new' },
    }),
    buildContext: async () => undefined,
};

export const BOLT = {
    id: 's1',
    campaignId: 'c1',
    name: 'Bolt',
    level: 1,
    groupId: null,
    icon: null,
    dice: 1,
    dieSides: 6,
    cost: 'action',
    casting: { magic: { cn: 0, kind: 'arcane', overcast: null } },
    targeting: { kind: 'enemy' },
    resolution: { kind: 'auto' },
    spellEffects: [
        { kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'fire' },
    ],
    raceModifiers: [],
} as unknown as Spell;

const spell = serverSpellMutation({
    loadSpell: async () => BOLT,
    loadPool: async () => ({ units: [], races: [] }),
    loadInterruptSpells: async () => [],
});

const hit = serverAttackMutation({
    loadSpells: async () => [],
    loadPool: async () => ({ units: [], races: [] }),
});

const cast = {
    casterId: 'hero',
    spellId: 's1',
    targetIds: ['gob'],
    diceRolls: [3],
};

const move = (to: { x: number; y: number }, more: object = {}) => ({
    participantId: 'hero',
    to,
    ...more,
});

const attack = {
    attackerId: 'hero',
    attackId: 'sword',
    d20Roll: 15,
    damageRolls: [3],
};

const paused = (more: object = {}) => ({
    pendingChoice: {
        shown: { action: 'attack', actorId: 'hero', triggers: [], ...more },
        hidden: {
            request: { ...attack, targetId: 'gob' },
            seed: 7,
            userId: 'dm',
            isDM: true,
        },
    } as never,
});

const critChoice = createCritChoiceMutation({ attack: hit, spell });

const mage = {
    ...foeNear,
    spellcasting: {
        ...foeNear.spellcasting,
        spellSlots: { '3': { max: 1, current: 1 } },
        knownSpells: ['cs'],
    },
};

const watched: SpellLoaders = {
    loadSpell: async () => BOLT,
    loadPool: async () => ({ units: [], races: [] }),
    loadInterruptSpells: async () => [
        { id: 'cs', name: 'Counterspell', level: 3, range: 60 },
    ],
};

const counterWindow = serverCounterWindowMutation({
    spell: (options) => serverSpellMutation(watched, options),
});

const castAtMage: Request = {
    operation: 'spell',
    mutate: serverSpellMutation(watched),
    ps: [hero, mage, mate],
    body: cast,
};

const PAUSED: Row[] = [
    {
        does: 'a paused attack played on',
        in: D20,
        operation: 'crit-choice',
        mutate: critChoice,
        scene: paused(),
        body: { choices: {} },
    },
    {
        does: 'a paused attack called off',
        in: D20,
        operation: 'crit-choice',
        mutate: critChoice,
        scene: paused(),
        body: { cancel: true },
    },
    {
        does: 'a paused attack with fate refused',
        in: [CANON],
        operation: 'fate-reaction',
        mutate: createFateReactionMutation({ attack: hit }),
        scene: paused({
            negations: [
                { key: 'k', holderId: 'gob', actorId: 'hero', cost: 'x' },
            ],
        }),
        body: { answers: { k: false } },
    },
    {
        does: 'a cast nobody counters',
        in: D20,
        operation: 'counter-window',
        mutate: counterWindow,
        after: castAtMage,
        body: (scene) => ({
            action: 'closeAll',
            windowId: counterPendingOf(scene.pendingChoice)?.shown.windowId,
        }),
    },
];

const rolled = resolved({
    id: 'rolled',
    trigger: { event: 'turnEnd' },
    effects: [{ kind: 'check', dice: '1d20', atLeast: 11, success: [] }],
});

const waiting = data(hero, {
    pendingChecks: [
        {
            id: 'c',
            ownerId: 'hero',
            abilityKey: rolled.key,
            fallback: rolled,
            effectIndex: 0,
            event: { type: 'turnEnd', actorId: 'hero' },
            round: 1,
            depth: 0,
            dice: '1d20',
            bonus: 0,
            atLeast: 11,
        },
    ],
});

const CORE: Row[] = [
    {
        does: 'a check rolled',
        operation: 'check-roll',
        ps: [waiting, foeNear],
        body: {
            rolls: [{ participantId: 'hero', checkId: 'c', dice: 'auto' }],
        },
    },
    {
        does: 'an action ability',
        operation: 'ability-action',
        body: { participantId: 'hero', abilityKey: strike.key },
    },
    {
        does: 'a bonus action',
        operation: 'bonus-action',
        body: { participantId: 'hero', abilityKey: rally.key },
    },
    {
        does: 'an aura',
        operation: 'aura-zone',
        body: {
            participantId: 'hero',
            auraId: `${aura.key}:nearbyAllies`,
            targetIds: ['hero'],
        },
    },
    {
        does: 'an attack of a player',
        in: D20,
        operation: 'attack',
        by: 'user-1',
        mutate: hit,
        body: { ...attack, targetId: 'gob' },
    },
    {
        does: 'an attack of the canon',
        in: [CANON],
        operation: 'attack',
        mutate: hit,
        body: { ...attack, targetId: 'gob' },
    },
    {
        does: 'an attack on a wall',
        in: D20,
        operation: 'attack',
        body: { ...attack, targetSegmentId: 's0' },
    },
    {
        does: 'a spell of a player',
        in: D20,
        operation: 'spell',
        by: 'user-1',
        mutate: spell,
        body: cast,
    },
    {
        does: 'a spell of the canon',
        in: [CANON],
        operation: 'spell',
        mutate: spell,
        body: { ...cast, castRoll: 12 },
    },
    {
        does: 'a participant joins',
        operation: 'add-participant',
        mutate: createAddParticipantMutation(loaders as never),
        body: { sourceId: 'x', type: 'unit', side: 'enemy', quantity: 1 },
    },
    {
        does: 'a change of gear',
        operation: 'swap-gear',
        mutate: createSwapGearMutation(loaders as never),
        body: { participantId: 'hero' },
    },
    {
        does: 'fresh sources',
        operation: 'refresh-sources',
        mutate: createRefreshSourcesMutation(loaders as never),
    },
    {
        does: 'a condition',
        in: D20,
        operation: 'conditions',
        body: { action: 'apply', participantId: 'gob', condition: 'prone' },
    },
    {
        does: 'a player who left',
        operation: 'reassign-controller',
        outside: { schema: reassignControllerSchema },
        mutate: reassignControllerMutation,
        body: { userId: 'user-2' },
    },
    {
        does: 'a new order',
        operation: 'initiative-reorder',
        body: { order: ['hero', 'mate', 'gob', 'far'] },
    },
    { does: 'a new roll of initiative', operation: 'initiative-roll' },
    {
        does: 'a plan written',
        operation: 'plan-update',
        body: { triggers: [] },
    },
    {
        does: 'a plan applied',
        operation: 'plan-resolve',
        body: { itemId: 'item', apply: 'all' },
    },
    {
        does: 'a reserve revealed',
        operation: 'reveal-participant',
        pending: [reserved],
        body: { participantIds: ['late'] },
    },
    {
        does: 'stronger enemies',
        operation: 'scale-units',
        body: { direction: 'buff' },
    },
    {
        does: 'a unit given to a player',
        operation: 'unit-control',
        body: { mode: 'assign', participantId: 'mate', controlledBy: 'user-1' },
    },
    {
        does: 'hit points by the DM',
        operation: 'participants.patch',
        participantId: 'gob',
        body: { currentHp: 5 },
    },
    {
        does: 'a kill by the DM',
        operation: 'participants.patch',
        participantId: 'gob',
        body: { kill: true },
    },
    {
        does: 'a removal out of turn',
        operation: 'participants.patch',
        participantId: 'gob',
        body: { removeFromBattle: true },
    },
    {
        does: 'a return to the reserve',
        operation: 'participants.patch',
        participantId: 'gob',
        body: { returnToReserve: true },
    },
    {
        does: 'a moved zone',
        operation: 'zone-move',
        body: { zoneId: 'mire', to: { x: 6, y: 4 } },
    },
    {
        does: 'a moved sensor',
        operation: 'sensor-move',
        body: { sensorId: 'eye', to: { x: 6, y: 3 } },
    },
];

const returning = {
    ...data(hero, {
        turnStartPosition: { x: 1, y: 1 },
        resolvedAbilities: [
            resolved({
                trigger: { event: 'passive' },
                effects: [{ kind: 'flag', flag: 'strikeAndReturn' }],
            }),
        ],
    }),
    actionFlags: { ...hero.actionFlags, hasUsedAction: true },
};

const MOVES: Row[] = [
    {
        does: 'a walk',
        operation: 'move',
        by: 'user-1',
        body: move({ x: 1, y: 2 }),
    },
    {
        does: 'a walk past an enemy',
        operation: 'move',
        by: 'user-1',
        ps: [hero, data(foeNear, { position: { x: 3, y: 1 } }), mate],
        body: move({ x: 0, y: 2 }),
        in: D20,
    },
    {
        does: 'a walk into a zone',
        operation: 'move',
        by: 'user-1',
        body: move({ x: 5, y: 4 }),
        ps: [hero, data(foeNear, { position: { x: 11, y: 0 } }), mate],
    },
    {
        does: 'a free move of the DM',
        operation: 'move',
        body: move({ x: 6, y: 5 }, { free: true }),
    },
    {
        does: 'a token moved out of turn',
        operation: 'move',
        body: { participantId: 'gob', to: { x: 8, y: 2 } },
    },
    {
        does: 'a return to the start',
        operation: 'move',
        by: 'user-1',
        body: move({ x: 1, y: 1 }, { returnToStart: true }),
        ps: [returning, foeNear, mate],
    },
    {
        does: 'a step in a maze',
        operation: 'move',
        by: 'user-1',
        map: MAZE,
        body: move({ x: 2, y: 3 }),
    },
    {
        does: 'a token placed in a maze',
        operation: 'move',
        map: MAZE,
        body: move({ x: 5, y: 5 }, { free: true }),
    },
    {
        does: 'a mark in a maze',
        operation: 'maze-mark',
        by: 'user-1',
        map: MAZE,
        body: { participantId: 'hero', symbol: 'cross' },
    },
    {
        does: 'the dark of a maze',
        operation: 'maze',
        map: MAZE,
        body: { op: 'dark', on: true },
    },
];

const MAPS: Row[] = [
    {
        does: 'terrain',
        operation: 'map-terrain',
        body: { cells: ['8:4'], terrain: { kind: 'hazard' } },
    },
    {
        does: 'walls',
        operation: 'map-walls',
        body: { kind: 'walls', add: ['8:3:e'], remove: [] },
    },
    {
        does: 'a broken wall',
        operation: 'map-edge-remove',
        body: { edges: ['7:0:e'] },
    },
    { does: 'fog', operation: 'map-fog', body: { mode: 'reveal' } },
    {
        does: 'a door',
        operation: 'map-door-toggle',
        body: { edge: '7:1:e', open: true },
    },
    { does: 'a new version of the map', operation: 'map-update', linked: true },
    {
        does: 'a picture',
        operation: 'map-background',
        body: { background: null },
    },
    { does: 'motion', operation: 'map-motion', body: { motion: null } },
    {
        does: 'the colour of the steps',
        operation: 'map-move-color',
        body: { moveColor: '#ff0000' },
    },
    {
        does: 'light',
        operation: 'map-light',
        body: { ambientLight: 'darkness' },
    },
    { does: 'the look', operation: 'map-look', body: { lights: [] } },
    { does: 'weather', operation: 'map-weather', body: { weather: 'rain' } },
];

const FIFTH_ONLY: Row[] = [
    {
        does: 'a core action',
        operation: 'core-action',
        body: { action: 'dodge', participantId: 'hero' },
    },
    {
        does: 'a readied attack',
        operation: 'core-action',
        ps: [
            data(hero, { readied: { kind: 'attack', round: 1 } } as never),
            ...PARTY.slice(1),
        ],
        body: {
            action: 'readiedAttack',
            participantId: 'hero',
            targetId: 'gob',
        },
    },
    {
        does: 'a legendary attack',
        operation: 'legendary',
        ps: [
            hero,
            data(foeNear, {
                legendary: { actions: 3, actionsLeft: 3, resistLeft: 0 },
            }),
            mate,
        ],
        body: {
            participantId: 'gob',
            option: { kind: 'attack', attackIndex: 0, targetId: 'hero' },
        },
    },
].map((r) => ({ ...r, in: [FIFTH] }));

const conditioned = (key: string, p: BattleParticipant = hero) =>
    applyWfrpCondition([p], p.basicInfo.id, {
        key,
        levels: 2,
        round: 1,
        sourceName: 'x',
    }).participants[0];

const talent = (name: string) =>
    data(hero, {
        resolvedAbilities: [
            resolved({
                trigger: { event: 'passive' },
                effects: [{ kind: 'wfrpTalent', talent: name } as never],
            }),
        ],
    });

const engaged = withWfrpState(foeNear, { engagedWith: { hero: 2 } });

const me = { participantId: 'hero' };

const WFRP_ONLY: Row[] = [
    {
        does: 'a test against a condition',
        operation: 'condition-test',
        ps: [conditioned('bleeding'), foeNear],
        body: { ...me, condition: 'bleeding', roll: 10 },
    },
    {
        does: 'a condition of the system',
        operation: 'system-condition',
        body: {
            action: 'apply',
            participantId: 'gob',
            condition: 'bleeding',
            levels: 1,
        },
    },
    {
        does: 'fortune against a condition',
        operation: 'fortune-condition',
        ps: [withWfrpState(conditioned('bleeding'), { fortune: 2 }), foeNear],
        body: { ...me, condition: 'bleeding' },
    },
    {
        does: 'momentum of a fighter',
        operation: 'momentum',
        ps: [withWfrpState(hero, { momentum: true }), foeNear, mate],
        body: { ...me, mode: 'leadership', allyId: 'mate', roll: 10 },
    },
    {
        does: 'a disengage',
        operation: 'disengage',
        ps: [withWfrpState(hero, { momentum: true }), engaged],
        body: me,
    },
    { does: 'an aim', operation: 'aim', body: { ...me, targetId: 'far' } },
    {
        does: 'a defensive stance',
        operation: 'defensive',
        body: { ...me, skill: 'dodge' },
    },
    { does: 'a flight', operation: 'flee', ps: [hero, engaged], body: me },
    {
        does: 'a grapple',
        operation: 'grapple',
        ps: [
            withWfrpState(hero, { grapple: { with: 'gob', holder: true } }),
            withWfrpState(foeNear, {
                grapple: { with: 'hero', holder: false },
            }),
        ],
        body: { ...me, choice: 'damage', roll: 10 },
    },
    { does: 'a mount', operation: 'mounted', body: { ...me, mountId: 'mate' } },
    { does: 'a run', operation: 'movement', body: { ...me, kind: 'run' } },
    {
        does: 'an action of a talent',
        operation: 'talent-action',
        ps: [talent('distract'), foeNear],
        body: { ...me, targetId: 'gob', talent: 'distract', roll: 10 },
    },
    { does: 'a channel', operation: 'channel', body: { ...me, roll: 20 } },
    {
        does: 'a dispel',
        operation: 'dispel',
        ps: [
            hero,
            withMagicState(foeNear, {
                held: [{ castId: 'c', spellName: 'Shell', cn: 0 }],
            }),
        ],
        body: { ...me, targetId: 'gob', mode: 'persistent', roll: 10 },
    },
    {
        does: 'a malignant influence',
        operation: 'malignant',
        body: { ...me, on: true },
    },
    {
        does: 'a sustained zone',
        operation: 'sustain-zone',
        body: { ...me, zoneId: 'mire', roll: 1 },
    },
    {
        does: 'a frenzy',
        operation: 'frenzy',
        ps: [talent('frenzy'), foeNear],
        body: { ...me, roll: 1 },
    },
    {
        does: 'an intimidation',
        operation: 'intimidate',
        body: { ...me, targetId: 'gob', roll: 12 },
    },
    {
        does: 'a passion let go',
        operation: 'passion',
        ps: [
            withPsychologyState(hero, {
                compelled: { k: { group: 'x', round: 1 } },
            } as never),
            foeNear,
        ],
        body: { ...me, mode: 'release', key: 'k' },
    },
].map((r) => ({ ...r, in: [CANON] }));

export const ROWS: Row[] = [
    ...CORE,
    ...PAUSED,
    ...MOVES,
    ...MAPS,
    ...FIFTH_ONLY,
    ...WFRP_ONLY,
];
