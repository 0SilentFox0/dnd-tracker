'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { SpellOnlyField } from '../SpellOnlyField';

import { AbilityListEditor } from '@/components/abilities/editor/AbilityListEditor';
import { useAbilityEditor } from '@/components/abilities/editor/editor-context';

export function GrantAbilityEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'grantAbility'>) {
    const { campaignId } = useAbilityEditor();

    const owner = { kind: 'grantAbility', effect, path } as const;

    const field = (
        name: string,
        input: 'toggle' | 'duration' | 'select',
        options?: readonly string[]
    ) => (
        <SpellOnlyField
            owner={owner}
            field={{ name, input, options }}
            onChange={onChange}
        />
    );

    return (
        <>
            {field('target', 'select', ['self', 'targets'])}
            {field('duration', 'duration')}
            {field('useCasterDc', 'toggle')}
            {field('consumeOnUse', 'toggle')}
            <div className="col-span-6">
                <AbilityListEditor
                    display={{ single: true }}
                    campaignId={campaignId}
                    value={[effect.ability]}
                    onChange={(list) =>
                        onChange({
                            ...effect,
                            ability: list[0] ?? effect.ability,
                        })
                    }
                />
            </div>
        </>
    );
}
