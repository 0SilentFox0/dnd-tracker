import { describe, expect, it } from 'vitest';

import { updateSpellSchema } from '@/lib/schemas';
import { withoutFields } from '@/lib/utils/content/edit-patch';
import { assertManualActivation } from '@/lib/utils/spells/model/execution';
import {
    defaultSpellForm,
    spellEditPatch,
    spellGroupsOf,
} from '@/lib/utils/spells/model/form';
import type { Spell } from '@/types/content/spells';

const seed = {
    ...defaultSpellForm(),
    name: 'Ward',
    executionMode: 'manual' as const,
};

const stored = { ...seed, id: 's1' } as unknown as Spell;

const switched = { ...seed, executionMode: 'native' as const };

describe('an edit that makes a manual spell automatic', () => {
    it('carries the full mechanics the server asks for', () => {
        const patch = spellEditPatch(seed, switched, stored);

        const { _base, ...body } = patch;

        const parsed = updateSpellSchema.parse(body);

        expect(() => assertManualActivation('manual', parsed)).not.toThrow();
        expect(Object.keys(_base)).toContain('targeting');
    });

    it('drops the whole switch when one of those fields is left to the other side', () => {
        const rest = withoutFields(
            spellEditPatch(seed, switched, stored),
            ['targeting'],
            spellGroupsOf(seed, switched)
        );

        expect(rest).not.toHaveProperty('executionMode');
    });

    it('leaves a rename of a manual spell a rename', () => {
        const { _base, ...body } = spellEditPatch(
            seed,
            { ...seed, name: 'Ward II' },
            stored
        );

        expect(Object.keys(body)).toEqual(['name']);
    });
});
