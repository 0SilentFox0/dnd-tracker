'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';
import { SpellOnlyField } from '../SpellOnlyField';

import { useTranslator } from '@/lib/i18n/react/use-translator';

export function MoveSelfEditor({
    effect,
    path,
    onChange,
}: SpellOnlyEditorProps<'moveSelf'>) {
    const t = useTranslator('editors');

    return (
        <>
            <SpellOnlyField
                owner={{ kind: 'moveSelf', effect, path }}
                field={{
                    name: 'to',
                    input: 'select',
                    options: ['adjacentToTarget', 'aimEnd'],
                }}
                onChange={onChange}
            />
            <p className="col-span-6 text-xs text-muted-foreground">
                {t('spellEffects.hints.moveSelf')}
            </p>
        </>
    );
}
