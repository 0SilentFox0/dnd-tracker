import { describe, expect, it } from 'vitest';

import { moduleQueryKeys } from '@/lib/hooks/systems/module-queries';
import { skillKeys } from '@/systems/skilltrees/hooks/keys';

const C = 'c1';

describe('skillKeys', () => {
    it('the first segment is kebab-case', () => {
        for (const key of [
            skillKeys.list(C),
            skillKeys.byMainSkill(C, 'm1'),
            skillKeys.detail(C, 's1'),
            skillKeys.mainSkills(C),
            skillKeys.trees(C),
            skillKeys.progressionOf(C),
            skillKeys.progression(C, 'ch1'),
        ])
            expect(String(key[0])).toMatch(/^[a-z]+(-[a-z]+)*$/);
    });

    it('prefix keys invalidate the keys built on them', () => {
        expect(skillKeys.progression(C, 'ch1').slice(0, 2)).toEqual(
            skillKeys.progressionOf(C)
        );
        expect(skillKeys.byMainSkill(C, 'm1').slice(0, 2)).toEqual(
            skillKeys.list(C)
        );
    });

    it('the stale queries declared in meta are these keys', () => {
        expect(moduleQueryKeys('races', C)).toEqual([skillKeys.trees(C)]);
        expect(moduleQueryKeys('characters', C)).toEqual([
            skillKeys.progressionOf(C),
        ]);
        expect(moduleQueryKeys('characters', C, 'ch1')).toEqual([
            skillKeys.progression(C, 'ch1'),
        ]);
    });
});
