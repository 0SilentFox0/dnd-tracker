'use client';

import { useDeferredValue } from 'react';
import { useTranslations } from 'next-intl';

import { HudSection } from '@/components/hud/form';
import { SpellPreviewCard } from '@/components/spells/form/preview/SpellPreviewCard';
import type { SpellFormData } from '@/components/spells/form/spell-form-defaults';

export function SpellFormPreview({
    data,
    groupName,
}: {
    data: SpellFormData;
    groupName: string | null;
}) {
    const t = useTranslations('common.ui');

    const deferred = useDeferredValue(data);

    return (
        <HudSection title={t('previewTitle')}>
            <SpellPreviewCard data={deferred} groupName={groupName} />
        </HudSection>
    );
}
