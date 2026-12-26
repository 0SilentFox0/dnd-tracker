import { describe, expect, it } from 'vitest';

import { AttackType } from '@/lib/constants/battle';
import {
    answer,
    at,
    casterOf,
    contextOf,
    D20,
    far,
    foe,
    FOG,
    near,
    type Over,
    UNLIT,
    VEIL,
    withEffect,
} from '@/lib/server/battles/mutations/spell/__tests__/fog-fixtures';
import { mutateSystemOperation } from '@/lib/server/battles/system-operations';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';

/** Nothing is open: even an enemy in the next cell stays hidden */
const DARK: Over = { fog: { mode: 'reveal', revealed: [], visionRadius: 0 } };

const OPEN: Over = { fog: { ...FOG, mode: 'off' } };

const CANON = parseRules({ ...WFRP_RULES, edition: { preset: 'canon5e' } });

const armed = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        attacks: [
            {
                id: 'bow',
                name: 'Bow',
                type: AttackType.RANGED,
                range: '60 ft',
                attackBonus: 5,
                damageDice: '1d6',
                damageType: 'piercing',
            },
        ],
    },
});

const hero = (rules: Ruleset) => armed(at(casterOf(rules), 1));

const beside = at(foe('beside'), 2);

const run = (
    rules: Ruleset,
    operation: string,
    body: Record<string, unknown>,
    participants: BattleParticipant[],
    over: Over
) =>
    mutateSystemOperation(operation, 'missing')(
        contextOf(rules, participants, over),
        { participantId: 'hero', ...body }
    );

interface Case {
    rules: Ruleset;
    operation: string;
    body: Record<string, unknown>;
    actor?: (p: BattleParticipant) => BattleParticipant;
    foe?: BattleParticipant;
}

const readied = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, readied: { kind: 'attack', round: 1 } },
});

const talented =
    (talent: string) =>
    (p: BattleParticipant): BattleParticipant => ({
        ...p,
        battleData: {
            ...p.battleData,
            resolvedAbilities: [
                resolved({
                    trigger: { event: 'passive' },
                    effects: [{ kind: 'wfrpTalent', talent } as never],
                }),
            ],
        },
    });

const CASES: [string, Case][] = [
    ...(['help', 'grapple'] as const).map((action): [string, Case] => [
        action,
        { rules: D20, operation: 'core-action', body: { action } },
    ]),
    [
        'shove',
        {
            rules: D20,
            operation: 'core-action',
            body: { action: 'shove', mode: 'push' },
        },
    ],
    [
        'a readied attack',
        {
            rules: D20,
            operation: 'core-action',
            body: { action: 'readiedAttack' },
            actor: readied,
        },
    ],
    ['aim', { rules: CANON, operation: 'aim', body: {} }],
    [
        'charge',
        {
            rules: CANON,
            operation: 'movement',
            body: { kind: 'charge', serverRoll: true },
            foe: near,
        },
    ],
    [
        'intimidate',
        { rules: CANON, operation: 'intimidate', body: { serverRoll: true } },
    ],
    [
        'dispel',
        {
            rules: CANON,
            operation: 'dispel',
            body: { mode: 'persistent', serverRoll: true },
            actor: () => armed(at(casterOf(WFRP_RULES), 1)),
        },
    ],
    ...['distract', 'inFighter'].map((talent): [string, Case] => [
        talent,
        {
            rules: CANON,
            operation: 'talent-action',
            body: { talent, serverRoll: true },
            actor: talented(talent),
        },
    ]),
];

describe.each(CASES)('%s and an enemy in the fog', (_name, sample) => {
    const enemy = sample.foe ?? beside;

    const party = [
        (sample.actor ?? ((p) => p))(hero(sample.rules)),
        enemy,
    ];

    const act = (targetId: string, over: Over) =>
        run(
            sample.rules,
            sample.operation,
            { ...sample.body, targetId },
            party,
            over
        );

    const id = enemy.basicInfo.id;

    it('gets the answer of an unknown target', async () => {
        const hidden = await answer(act(id, DARK));

        expect(hidden).not.toBe('accepted');
        expect(hidden).toEqual(await answer(act('ghost', DARK)));
    });

    it.each(UNLIT)('the same in %s', async (_n, over) => {
        const [actor] = party;

        const sent = (targetId: string) =>
            answer(
                run(
                    sample.rules,
                    sample.operation,
                    { ...sample.body, targetId },
                    [actor, far],
                    over
                )
            );

        const hidden = await sent('far');

        expect(hidden).not.toBe('accepted');
        expect(hidden).toEqual(await sent('ghost'));
    });

    it('an invisible one is acted on like a seen one, or gets the same answer', async () => {
        const sent = (targetId: string, p: BattleParticipant) =>
            answer(
                run(
                    sample.rules,
                    sample.operation,
                    { ...sample.body, targetId },
                    [party[0], p],
                    OPEN
                )
            );

        const seen = await sent(id, enemy);

        expect(await sent(id, withEffect(enemy, VEIL))).toEqual(
            seen === 'accepted' ? seen : await sent('ghost', enemy)
        );
    });

    it.each<[string, Over]>([
        ['the fog is off', OPEN],
        ['the DM', { ...DARK, isDM: true, userId: 'dm' }],
    ])('is a target as before: %s', async (_n, over) => {
        const seen = await answer(act(id, over));

        expect(seen).not.toEqual(await answer(act('ghost', over)));
    });
});

it('a hero held by a hidden enemy still breaks free of the grapple', async () => {
    const held = withWfrpState(hero(CANON), {
        grapple: { with: 'beside', holder: false },
    });

    const out = run(
        CANON,
        'grapple',
        { choice: 'free', serverRoll: true },
        [held, beside],
        DARK
    );

    expect(await answer(out)).toBe('accepted');
});
