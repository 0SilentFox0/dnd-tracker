import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

export function ProgressionManageActions({
    orphanCount,
    onClearOrphans,
    onReset,
}: {
    orphanCount: number;
    onClearOrphans: () => void;
    onReset: () => void;
}) {
    const t = useTranslations('skillTree.progression');

    return (
        <div className="flex flex-wrap gap-2 px-4 py-3">
            {orphanCount > 0 && (
                <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0 text-xs text-hud-text"
                    onClick={onClearOrphans}
                >
                    {t('orphans', { count: orphanCount })}
                </Button>
            )}
            <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs text-hud-danger"
                onClick={onReset}
            >
                {t('reset')}
            </Button>
        </div>
    );
}
