'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { SpellOnlyField } from '../SpellOnlyField';

export function SuppressConditionsEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'suppressConditions'>) {
    const owner = { kind: 'suppressConditions', effect, path } as const;

    return (
        <>
            <SpellOnlyField
                owner={owner}
                field={{ name: 'conditions', input: 'strings' }}
                onChange={onChange}
            />
            <SpellOnlyField
                owner={owner}
                field={{ name: 'rounds', input: 'number' }}
                onChange={onChange}
            />
        </>
    );
}
