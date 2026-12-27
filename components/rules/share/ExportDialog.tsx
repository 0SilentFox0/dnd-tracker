'use client';

import { useTranslations } from 'next-intl';
import { Download } from 'lucide-react';

import { FormAlert, LoadingState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useRulesExport } from '@/lib/hooks/rules-share';

export function ExportDialog({
    campaignId,
    onClose,
}: {
    campaignId: string;
    onClose: () => void;
}) {
    const t = useTranslations('rulesShare.export');

    const file = useRulesExport(campaignId);

    const { hidden, skipped, iconsDropped } = file.notes;

    return (
        <ResponsiveDialog
            hud
            open
            onOpenChange={(open) => !open && onClose()}
            title={t('title')}
            description={t('description')}
            footer={
                <Button
                    type="button"
                    disabled={!file.canDownload}
                    onClick={() => {
                        file.download();
                        onClose();
                    }}
                >
                    <Download aria-hidden />
                    {t('download')}
                </Button>
            }
        >
            <div className="space-y-4">
                {file.isLoading && <LoadingState />}
                {file.isEmpty && (
                    <p className="text-sm text-hud-muted">{t('nothing')}</p>
                )}
                {!file.isLoading && !file.isEmpty && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-11"
                        onClick={file.toggleAll}
                    >
                        {t(file.anyChecked ? 'clearAll' : 'selectAll')}
                    </Button>
                )}
                {(['mechanics', 'scales'] as const).map(
                    (kind) =>
                        file.items[kind].length > 0 && (
                            <fieldset key={kind} className="space-y-1">
                                <legend className="text-sm text-hud-muted">
                                    {t(kind)}
                                </legend>
                                {file.items[kind].map((item) => (
                                    <Label variant="plain"
                                        key={item.id}
                                        className="flex min-h-11 items-center gap-3"
                                    >
                                        <Checkbox
                                            checked={item.checked}
                                            onCheckedChange={() =>
                                                file.toggle(kind, item.id)
                                            }
                                        />
                                        <span className="min-w-0 break-words">
                                            {item.name}
                                        </span>
                                    </Label>
                                ))}
                            </fieldset>
                        )
                )}
                {hidden.length > 0 && (
                    <p role="status" className="text-sm text-hud-danger">
                        {t('hiddenScale', { names: hidden.join(', ') })}
                    </p>
                )}
                {skipped.map((name) => (
                    <p key={name} className="text-sm text-hud-muted">
                        {t('skipped', { name })}
                    </p>
                ))}
                {iconsDropped.length > 0 && (
                    <p className="text-sm text-hud-muted">
                        {t('iconsDropped', { names: iconsDropped.join(', ') })}
                    </p>
                )}
                {file.error && <FormAlert>{file.error}</FormAlert>}
            </div>
        </ResponsiveDialog>
    );
}
