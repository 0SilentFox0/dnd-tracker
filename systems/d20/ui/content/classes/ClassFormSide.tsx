'use client';

import { useTranslations } from 'next-intl';

import { SourceNotes } from '@/components/content-import/shared/SourceNotes';
import { HudSection } from '@/components/hud/form';
import type { ClassFormData } from '@/systems/d20/rules/classes/types';
import { ClassPreviewCard } from '@/systems/d20/ui/content/classes/ClassPreviewCard';
import type { ClassForReference } from '@/types/content/info-reference';

export function ClassFormSide({
    campaignId,
    classId,
    data,
    preview,
}: {
    campaignId: string;
    classId: string;
    data: ClassFormData;
    preview: ClassForReference;
}) {
    const tc = useTranslations('common');

    return (
        <>
            <HudSection title={tc('ui.previewTitle')}>
                <ClassPreviewCard data={data} preview={preview} />
            </HudSection>
            <SourceNotes
                campaignId={campaignId}
                kind="classes"
                targetId={classId}
            />
        </>
    );
}
