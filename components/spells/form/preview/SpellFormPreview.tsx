'use client';

import { useDeferredValue } from 'react';
import { useTranslations } from 'next-intl';

import { HudSection } from '@/components/hud/form';
import { SpellPreviewCard } from '@/components/spells/form/preview/SpellPreviewCard';
import type { SpellFormData } from '@/components/spells/form/spell-form-defaults';
import type { SpellGroup } from '@/types/content/spells';

export function SpellFormPreview({
    data,
    groups,
}: {
    data: SpellFormData;
    groups: SpellGroup[];
}) {
    const t = useTranslations('common.ui');

    const deferred = useDeferredValue(data);

    return (
        <HudSection title={t('previewTitle')}>
            <SpellPreviewCard
                data={deferred}
                groupName={
                    groups.find((g) => g.id === deferred.groupId)?.name ?? null
                }
            />
        </HudSection>
    );
}
