import { describe, expect, it } from 'vitest';

import { systemUiOf } from '@/components/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import { getBattleOperation } from '@/lib/server/battles/operations/operations';
import { systemServerOf } from '@/lib/server/systems/registry';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { runJoinTriggers } from '@/lib/utils/battle/turn/round/join-triggers';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    listableModules,
    moduleToggles,
} from '@/lib/utils/rules/systems/catalog';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { wfrpPsychologyGate } from '@/systems/wfrppsychology/rules/psychology-gate';
import {
    psychologyState,
    withPsychologyState,
} from '@/systems/wfrppsychology/rules/state';
import type { BattleParticipant } from '@/types/battle';

const ROUTES = ['frenzy', 'intimidate', 'passion'];

const OFF = ['-wfrppsychology'];

const rulesOf = (modules?: string[]) => ({
    ...WFRP_RULES,
    system: { key: 'wfrp', modules },
});

const layersOf = (modules?: string[]) => {
    const { combat, ext } = ruleSystemOf(rulesOf(modules));

    return {
        gates: combat.turn?.actGates ?? [],
        hooks: ext?.wfrp?.combat ?? {},
        routes: Object.keys(systemServerOf(rulesOf(modules)).battle ?? {}),
        panels: systemUiOf('wfrp', modules).battle?.heroPanels ?? [],
    };
};

const hero = (): BattleParticipant => {
    const p = makeParticipant({ id: 'h', side: ParticipantSide.ALLY });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            ...wfrpAbilitiesOf(DEFAULT_CHARACTERISTICS),
        },
    };
};

const scary = makeParticipant({
    id: 'm',
    side: ParticipantSide.ENEMY,
    abilities: [
        trait([{ kind: 'wfrpPsychology', psychology: 'fear', value: 1 }]),
    ],
});

const join = (modules?: string[], me = hero()) =>
    runJoinTriggers([me, scary], {
        round: 1,
        rng: () => 0.9,
        map: null,
        rules: rulesOf(modules),
    });

describe('wfrppsychology module composition', () => {
    it.each([
        ['no list', undefined],
        ['an empty list', []],
    ])('is on for a campaign with %s', (_, modules) => {
        const on = layersOf(modules);

        expect(on.gates).toContain(wfrpPsychologyGate);
        expect(on.hooks.leadershipGained).toHaveLength(1);
        expect(on.hooks.psychologyCleansed).toHaveLength(1);
        expect(on.routes).toEqual(expect.arrayContaining(ROUTES));
        expect(join(modules).joinTests.targets).toHaveLength(1);
    });

    it('takes its hooks, actions and panel away when switched off', () => {
        const on = layersOf();

        const off = layersOf(OFF);

        expect(off.gates).not.toContain(wfrpPsychologyGate);
        expect(off.hooks.leadershipGained).toBeUndefined();
        expect(off.hooks.psychologyCleansed).toBeUndefined();
        expect(off.hooks.concealedLines).toBeUndefined();
        expect(off.routes).toEqual(
            on.routes.filter((key) => !ROUTES.includes(key))
        );
        expect(off.panels).toHaveLength(on.panels.length - 1);
        expect(join(OFF).joinTests).toEqual({ lines: [], targets: [] });
    });

    it.each(ROUTES)(
        '%s is refused in a battle without the module',
        async (key) => {
            const def = await getBattleOperation(key, {
                id: 'c',
                battleId: 'b',
            });

            for (const rules of [rulesOf(OFF), DEFAULT_RULES])
                await expect(
                    def.mutate({ meta: { rules } } as never, {} as never)
                ).rejects.toThrow('wfrpErrors.psychologyUnsupported');
        }
    );

    it('is a free switch of wfrp only', () => {
        const ids = (key: string) => moduleToggles({ key }).map((t) => t.id);

        expect(
            moduleToggles({ key: 'wfrp' }).find(
                (t) => t.id === 'wfrppsychology'
            )
        ).toEqual({
            id: 'wfrppsychology',
            active: true,
            available: true,
            toggle: 'free',
        });
        expect(ids('dnd5e')).not.toContain('wfrppsychology');
        expect(listableModules()).toContain('-wfrppsychology');
    });

    it('the state outlives a switch off and on', () => {
        const frenzied = withPsychologyState(hero(), { frenzy: true });

        const kept = join(OFF, frenzied).participants.find(
            (p) => p.basicInfo.id === 'h'
        )!;

        expect(psychologyState(kept)).toEqual({ frenzy: true });
    });
});
