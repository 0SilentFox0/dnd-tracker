'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { SpellOnlyField } from '../SpellOnlyField';

export function WorldTravelEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'worldTravel'>) {
    return (
        <SpellOnlyField
            owner={{ kind: 'worldTravel', effect, path }}
            field={{ name: 'companions', input: 'number' }}
            onChange={onChange}
        />
    );
}
