import { z } from 'zod';

import { SEEDED } from '../seeded-random';

import '@/lib/server/systems/registry';
import { prisma } from '@/lib/db';
import { counterWindowSchema } from '@/lib/schemas/battles';
import { legendaryMutation } from '@/lib/server/battles/mutations/core-action/legendary-mutation';
import { createCounterWindowMutation } from '@/lib/server/battles/mutations/counter-window/counter-window-mutation';
import { mutateSystemOperation } from '@/lib/server/battles/system-operations';
import { legendaryActionSchema } from '@/lib/utils/battle/actions/schema';
import { storedColumnUpdate } from '@/lib/utils/rules/systems/stored-columns';

const ROLL = { serverRoll: true };

/** A battle operation of a module, called by its registry name */
export const systemAction = (name: string) => ({
    access: 'member',
    requireStatus: 'active',
    schema: z.unknown(),
    mutate: mutateSystemOperation(name, 'unsupported'),
});

const legendary = () => ({
    access: 'dm',
    requireStatus: 'active',
    schema: legendaryActionSchema,
    mutate: legendaryMutation,
});

const lairAction = (owner: any, target: any) => ({
    action: 'legendary',
    participantId: owner.basicInfo.id,
    option: {
        kind: 'lair',
        abilityKey: owner.battleData.resolvedAbilities.find(
            (a: any) => a.limits?.lair
        )?.key,
        targetIds: [target.basicInfo.id],
    },
});

interface HeroTurn {
    call(label: string, options: object, body: object): Promise<any>;
    patch(participantId: string): object;
    strike(second: boolean, extra: object): Promise<any>;
}

/** The lair, the inspiration and the second weapon in one turn of the hero */
export async function d20ModuleSteps(
    { call, patch, strike }: HeroTurn,
    dragon: any,
    hero: any
): Promise<any[]> {
    await call('participants', patch(dragon.basicInfo.id), {
        lairActive: true,
    });

    return [
        await call('core-action', legendary(), lairAction(dragon, hero)),
        await strike(false, { useInspiration: true }),
        await strike(true, { offHand: true }),
    ];
}

const counterWindow = () => ({
    access: 'member',
    requireStatus: 'active',
    allowWhileCritPending: true,
    schema: counterWindowSchema,
    mutate: createCounterWindowMutation(),
});

type Others = { participantId: string; foe?: string; ally?: string };

/** Battle operations of the wfrp modules; a refusal (no talent, another edition) belongs to the reference too */
const WFRP_ACTIONS: ReadonlyArray<[string, (others: Others) => object]> = [
    ['frenzy', () => ROLL],
    ['channel', () => ROLL],
    ['intimidate', ({ foe }) => ({ targetId: foe, ...ROLL })],
    ['momentum', () => ({ mode: 'secondAttack', ...ROLL })],
    ['aim', ({ foe }) => ({ targetId: foe })],
    ['condition-test', () => ({ condition: 'broken', ...ROLL })],
    ['defensive', () => ({ skill: 'dodge' })],
    ['dispel', ({ foe }) => ({ targetId: foe, mode: 'persistent', ...ROLL })],
    ['movement', ({ foe }) => ({ kind: 'charge', targetId: foe, ...ROLL })],
    [
        'momentum',
        ({ ally }) => ({ mode: 'leadership', allyId: ally, ...ROLL }),
    ],
    ['disengage', () => ROLL],
    ['fortune-condition', () => ({ condition: 'broken' })],
    ['passion', () => ({ mode: 'release' })],
    [
        'talent-action',
        ({ foe }) => ({ targetId: foe, talent: 'distract', ...ROLL }),
    ],
    ['malignant', () => ({ on: true })],
    ['grapple', () => ({ choice: 'entangle', ...ROLL })],
    ['movement', () => ({ kind: 'run', ...ROLL })],
    ['flee', () => ({})],
];

/** The operations in turn order: every actor starts one further, so each of them gets its try */
export const operationsFrom = (turn: number, others: Others) =>
    WFRP_ACTIONS.map((_, i) => {
        const [name, body] = WFRP_ACTIONS[(turn + i) % WFRP_ACTIONS.length];

        return {
            name,
            body: { participantId: others.participantId, ...body(others) },
        };
    });

const critChoice = () => ({
    ...systemAction('crit-choice'),
    allowWhileCritPending: true,
});

const answerAll = (offers: any[] | undefined, answer: unknown) =>
    Object.fromEntries((offers ?? []).map((o) => [o.key, answer]));

interface PauseAnswer {
    label: string;
    options: object;
    body: object;
    as?: string;
}

/** The next answer to an open pause: a held die is spent, a system's reaction is taken, any other window the DM closes */
export function pauseAnswer(battle: any): PauseAnswer | null {
    const shown = battle?.pendingChoice;

    if (!shown) return null;

    const { windowId } = shown;

    if (!windowId)
        return {
            label: 'crit-choice',
            options: critChoice(),
            body: {
                choices: answerAll(shown.triggers, 'random'),
                riders: answerAll(shown.riders, true),
            },
        };

    const window = { label: 'counter-window', options: counterWindow() };

    const offer = shown.offers.find((o: any) => o.system && !o.answer);

    if (!offer) return { ...window, body: { action: 'closeAll', windowId } };

    const reactor = battle.initiativeOrder.find(
        (p: any) => p.basicInfo.id === offer.reactorId
    );

    return {
        ...window,
        body: { action: 'react', windowId, reactorId: offer.reactorId },
        as: offer.dm ? undefined : reactor?.basicInfo.controlledBy,
    };
}

/** Abilities no template unit has, given to copies of the template units */
const SWEEP_UNITS = {
    berserker: {
        unit: 'Scarred Brute',
        ability: {
            id: 'sweep-frenzy',
            name: 'Frenzy',
            trigger: { event: 'passive' },
            effects: [{ kind: 'wfrpPassion', passion: 'frenzy' }],
        },
    },
    lairDragon: {
        unit: 'Adult White Dragon',
        ability: {
            id: 'sweep-lair',
            name: 'Quake',
            trigger: { event: 'action' },
            limits: { lair: true },
            effects: [
                {
                    kind: 'dealDamage',
                    amount: '2d6',
                    damageType: 'cold',
                    target: 'allEnemies',
                },
            ],
        },
    },
};

export async function createSweepUnit(
    campaignId: string,
    key: keyof typeof SWEEP_UNITS
): Promise<string> {
    const { unit: name, ability } = SWEEP_UNITS[key];

    const { id: _, ...unit } = await prisma.unit.findFirstOrThrow({
        where: { campaignId, name },
    });

    const row = await prisma.unit.create({
        data: {
            ...unit,
            id: `sweep-${key}`,
            name: `TEST ${key}`,
            slug: null,
            sourceId: null,
            abilities: [...(unit.abilities as object[]), ability],
        } as any,
    });

    return row.id;
}

export const createSweepDragon = (campaignId: string) =>
    createSweepUnit(campaignId, 'lairDragon');

export const removeSweepUnits = () =>
    prisma.unit.deleteMany({ where: { id: { startsWith: 'sweep-' } } });

/** Rows of a killed seeded run: their ids are fixed, so they would clash with this one */
export async function dropSeededLeftovers(): Promise<void> {
    if (!SEEDED) return;

    const where = { id: { startsWith: 'sweep-' } };

    await prisma.battleScene.deleteMany({ where });
    await prisma.character.deleteMany({ where });
    await prisma.spell.deleteMany({ where });
    await removeSweepUnits();
}

/** Two light weapons and an inspiration for the hero of the d20 module check */
export async function armForModules(hero: any): Promise<void> {
    const weapons = await prisma.artifact.findMany({
        where: {
            campaignId: hero.campaignId,
            name: { in: ['Sickle', 'Club'] },
        },
        orderBy: { name: 'asc' },
    });

    const equipped = { weapon: weapons[0]?.id, shield: weapons[1]?.id };

    await prisma.characterInventory.upsert({
        where: { characterId: hero.id },
        update: { equipped },
        create: { characterId: hero.id, equipped },
    });
    await prisma.character.update({
        where: { id: hero.id },
        data: storedColumnUpdate(hero, 'inspiration', true) as any,
    });
}
