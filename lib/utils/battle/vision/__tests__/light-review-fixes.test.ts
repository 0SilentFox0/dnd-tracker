import { describe, expect, it } from 'vitest';

import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { AbilitySchema } from '@/lib/utils/abilities/schema/ability';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { canSee } from '@/lib/utils/battle/interaction/scene-marks';
import { headerForOtherMap } from '@/lib/utils/battle/map-storage/relink-scene';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { applyCondition5e } from '@/systems/d20/rules/conditions/apply';

describe('headerForOtherMap', () => {
    it('carries ambient light like weather', () => {
        const out = headerForOtherMap(
            testMap(10, 10, { ambientLight: 'dim', weather: 'rain' as never }),
            testMap(20, 20)
        );

        expect(out.ambientLight).toBe('dim');
        expect(out.cols).toBe(20);
    });

    it('carries the DM move colour to the other map', () => {
        const out = headerForOtherMap(
            testMap(10, 10, { moveColor: '#ff5d5d' }),
            testMap(20, 20)
        );

        expect(out.moveColor).toBe('#ff5d5d');
    });
});

describe('inLight in passives', () => {
    const ability = (event: string) => ({
        id: 'a',
        name: 'A',
        trigger: { event },
        condition: { type: 'inLight', who: 'self', level: 'bright' },
        effects: [{ kind: 'emitLight', bright: 10, dim: 10 }],
    });

    it('is rejected for a passive trigger', () => {
        const res = AbilitySchema.safeParse(ability('passive'));

        expect(res.success).toBe(false);
        expect(JSON.stringify(res.error?.issues)).toContain('passiveInLight');
    });

    it('is not rejected by the light rule for triggered abilities', () => {
        const res = AbilitySchema.safeParse(ability('action'));

        expect(JSON.stringify(res.error?.issues ?? [])).not.toContain(
            'passiveInLight'
        );
    });
});

describe('canSee revealed invisible creatures', () => {
    const actor = {
        isDM: false,
        viewer: { userId: 'u1' },
    } as Parameters<typeof canSee>[1];

    const invisible = (abilities: ReturnType<typeof resolved>[]) => {
        const ps = [placed('t', { at: { x: 1, y: 0 }, abilities })];

        return applyCondition5e(ps, 't', {
            key: 'invisible',
            rounds: 5,
            source: { participantId: 't', name: 't' },
            sourceName: 't',
            timedKey: 'invisible',
            round: 1,
            rules: DEFAULT_RULES,
        }).participants;
    };

    it('hides a plain invisible creature from players', () => {
        const ps = invisible([]);

        expect(canSee(ps[0], actor, ps)).toBe(false);
    });

    it('shows a revealed invisible creature', () => {
        const ps = invisible([
            resolved({
                trigger: { event: 'passive' },
                effects: [{ kind: 'flag', flag: 'revealed' } as never],
            }),
        ]);

        expect(canSee(ps[0], actor, ps)).toBe(true);
    });
});
