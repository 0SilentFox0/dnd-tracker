'use client';

import type { SpellOnlyEditorProps } from '../spell-only-types';

import { useTranslator } from '@/lib/i18n/react/use-translator';

export function AskDmEditor(_props: SpellOnlyEditorProps<'askDm'>) {
    const t = useTranslator('editors');

    return (
        <p className="col-span-6 text-xs text-muted-foreground">
            {t('spellEffects.hints.askDm')}
        </p>
    );
}
