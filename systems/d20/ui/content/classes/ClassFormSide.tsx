'use client';

import { ClassReferenceDetail } from '@/components/campaigns/info/detail/ClassReferenceDetail';
import { FormPreviewPanel } from '@/components/common/shell/FormPreviewPanel';
import { SourceNotes } from '@/components/content-import/shared/SourceNotes';
import type { ClassForReference } from '@/types/info-reference';

export function ClassFormSide({
    campaignId,
    classId,
    preview,
}: {
    campaignId: string;
    classId: string;
    preview: ClassForReference;
}) {
    return (
        <>
            <FormPreviewPanel>
                <ClassReferenceDetail
                    campaignId={campaignId}
                    item={preview}
                    isDM={false}
                />
            </FormPreviewPanel>
            <SourceNotes
                campaignId={campaignId}
                kind="classes"
                targetId={classId}
            />
        </>
    );
}
