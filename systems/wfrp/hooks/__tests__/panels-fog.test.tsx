// @vitest-environment happy-dom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useMomentumPanel } from '../useMomentumPanel';

import { AttackType } from '@/lib/constants/battle';
import {
    DARK_MAP,
    type FogCase,
    fogScene,
    SEEN_CASES,
} from '@/lib/hooks/battle/__tests__/fog-scene';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { parseRules } from '@/lib/utils/rules/schema';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { useDispelPanel } from '@/systems/wfrpmagic/hooks/useDispelPanel';
import { withMagicState } from '@/systems/wfrpmagic/rules/state';
import { usePsychologyPanel } from '@/systems/wfrppsychology/hooks/usePsychologyPanel';
import type { BattleParticipant } from '@/types/battle';

afterEach(cleanup);

const CANON = parseRules({ ...WFRP_RULES, edition: { preset: 'canon5e' } });

const distracting = resolved({
    trigger: { event: 'passive' },
    effects: [{ kind: 'wfrpTalent', talent: 'distract' } as never],
});

const holding = (p: BattleParticipant): BattleParticipant =>
    withMagicState(p, { held: [{ castId: 'c1', spellName: 'Ward', cn: 3 }] });

const ready = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    abilities: {
        ...p.abilities,
        system: slotOf({
            ...DEFAULT_CHARACTERISTICS,
            skillAdvances: { 'language:magick': 10 },
        }),
    },
    battleData: {
        ...p.battleData,
        attacks: p.battleData.attacks.map((a) => ({
            ...a,
            type: AttackType.RANGED,
        })),
        resolvedAbilities: [distracting],
    },
});

const offered = (given: FogCase) => {
    const { me, value, wrapper } = fogScene(given, {
        system: 'wfrp',
        prepare: (p) => holding(ready(p)),
    });

    value.battle = { ...value.battle, rules: CANON };

    const { result } = renderHook(
        () => ({
            momentum: useMomentumPanel(me),
            psychology: usePsychologyPanel(me),
            dispel: useDispelPanel(me),
        }),
        { wrapper }
    );

    const { momentum, psychology, dispel } = result.current;

    return {
        charge: momentum?.targets.charge.map((t) => t.id),
        aim: momentum?.targets.aim.map((t) => t.id),
        distract: momentum?.targets.distract.map((t) => t.id),
        intimidate: psychology?.intimidate.map((t) => t.id) ?? [],
        dispel: dispel?.targets.some((t) => t.targetId === 'gob') ?? false,
    };
};

describe('the action panels and the fog', () => {
    it.each<[string, FogCase]>([
        ['the fog', {}],
        ['the dark', { fog: 'off', map: DARK_MAP }],
    ])('do not offer an enemy hidden by %s', (_name, given) => {
        expect(offered(given)).toEqual({
            charge: [],
            aim: [],
            distract: [],
            intimidate: [],
            dispel: false,
        });
    });

    it.each(SEEN_CASES)('offer it when %s', (_name, given) => {
        expect(offered(given)).toMatchObject({
            aim: ['gob'],
            distract: ['gob'],
            intimidate: ['gob'],
            dispel: true,
        });
    });
});
