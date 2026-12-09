import { useTranslations } from 'next-intl';

import { Bone } from './Bone';
import { PageHeaderSkeleton } from './PageHeaderSkeleton';
import { SkeletonPage } from './SkeletonPage';

import { HudPanel } from '@/components/hud/page';

function Rows({ rows }: { rows: number }) {
    return (
        <div className="space-y-2">
            {Array.from({ length: rows }, (_, i) => (
                <div
                    key={i}
                    data-slot="skeleton-accordion-row"
                    className="flex items-center gap-2 rounded-lg border border-hud-rule px-4 py-3"
                >
                    <Bone className="h-5 w-40" />
                    <Bone className="h-5 w-8 rounded-full" />
                    <Bone className="ml-auto size-4" />
                </div>
            ))}
        </div>
    );
}

/** Mirrors the skills and artifacts lists: header, search, collapsed accordion groups (optionally inside a panel) */
export function AccordionListSkeleton({
    actions = 3,
    rows = 6,
    panel = false,
}: {
    actions?: number;
    rows?: number;
    panel?: boolean;
}) {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('list')} width="list">
            <PageHeaderSkeleton actions={actions} />
            <Bone className="h-10 w-full" />
            {panel ? (
                <HudPanel>
                    <Bone className="mb-3 h-6 w-48" />
                    <Rows rows={rows} />
                </HudPanel>
            ) : (
                <Rows rows={rows} />
            )}
        </SkeletonPage>
    );
}
