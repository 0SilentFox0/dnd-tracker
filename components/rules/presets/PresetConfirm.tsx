'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useTranslator } from '@/lib/i18n/react/use-translator';

export function PresetConfirm({
    title,
    sections,
    removed,
    overwrites,
    onConfirm,
    onCancel,
}: {
    title: string;
    sections: string[];
    removed: string[];
    /** Unsaved edits of the DM sit in some of the sections */
    overwrites: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}) {
    const t = useTranslator('rulePresets');

    const tc = useTranslations('common');

    return (
        <ResponsiveDialog
            hud
            open
            onOpenChange={(open) => !open && onCancel()}
            title={title}
            size="sm"
            footer={
                <>
                    <Button type="button" variant="outline" onClick={onCancel}>
                        {tc('actions.cancel')}
                    </Button>
                    <Button type="button" onClick={onConfirm}>
                        {t('confirm.apply')}
                    </Button>
                </>
            }
        >
            <div className="space-y-3 text-hud-ink">
                <p>{t('confirm.sections')}</p>
                <ul className="list-disc pl-5">
                    {sections.map((section) => (
                        <li key={section}>{section}</li>
                    ))}
                </ul>
                {removed.length > 0 && (
                    <>
                        <p>{t('confirm.removed')}</p>
                        <ul className="list-disc pl-5">
                            {removed.map((name, i) => (
                                <li key={i}>{name}</li>
                            ))}
                        </ul>
                    </>
                )}
                {overwrites && (
                    <p role="alert" className="text-hud-accent-fg">
                        {t('confirm.unsaved')}
                    </p>
                )}
            </div>
        </ResponsiveDialog>
    );
}
