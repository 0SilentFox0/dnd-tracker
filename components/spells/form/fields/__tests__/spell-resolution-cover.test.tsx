// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SpellResolutionFields } from '../SpellResolutionFields';

import { SpellResolutionSchema } from '@/lib/utils/spells/model/fields/targeting';
import type { SpellResolution } from '@/types/content/spells';

const LABEL = 'ignoresCover';

afterEach(cleanup);

function setup(initial: SpellResolution, classesEnabled = true) {
    let current = initial;

    function Host() {
        const [resolution, setResolution] = useState(initial);

        return (
            <SpellResolutionFields
                value={{ targeting: { kind: 'enemy' }, resolution }}
                onChange={(v) => {
                    current = v.resolution;
                    setResolution(v.resolution);
                }}
                options={[]}
                classesEnabled={classesEnabled}
                id={(name) => name}
            />
        );
    }

    render(<Host />);

    return () => SpellResolutionSchema.parse(current);
}

const cover = () => screen.queryByRole('switch', { name: new RegExp(LABEL) });

const dexterity: SpellResolution = {
    kind: 'save',
    ability: 'dexterity',
    onSuccess: 'half',
};

describe('the "ignores cover" switch of a spell', () => {
    it.each([
        ['an attack', { kind: 'attack', halfOnMiss: true } as const],
        ['a Dexterity save', dexterity],
    ])('%s: turns on and off, the rest stays', (_name, resolution) => {
        const now = setup(resolution);

        fireEvent.click(cover()!);
        expect(now()).toEqual({ ...resolution, ignoresCover: true });

        fireEvent.click(cover()!);
        expect(now()).toEqual(resolution);
    });

    it('is offered only where cover counts', () => {
        setup({ ...dexterity, ability: 'wisdom' });
        expect(cover()).toBeNull();
    });

    it('is not offered outside class rules', () => {
        setup(dexterity, false);
        expect(cover()).toBeNull();
    });
});
