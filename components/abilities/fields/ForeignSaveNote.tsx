'use client';

import { useAbilityEditor } from '@/components/abilities/editor/editor-context';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { saveKeysOf } from '@/lib/utils/abilities/saves-in-system';

/** Names a save stored before the rules changed; it stays on screen until it is removed */
export function ForeignSaveNote({ value }: { value: unknown }) {
    const t = useTranslator('abilityEditor');

    const { offers } = useAbilityComposition(useAbilityEditor().campaignId);

    return saveKeysOf(value).every(offers) ? null : (
        <p className="col-span-full text-xs text-muted-foreground">
            {t('fields.foreignSave')}
        </p>
    );
}
