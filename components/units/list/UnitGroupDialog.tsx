'use client';

import { useTranslations } from 'next-intl';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { EntityIcon } from '@/components/common/entity/images/EntityIcon';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/labeled-input';
import { useUpdateCampaignRules } from '@/lib/hooks/campaigns';
import { useDialogSession, useDraftState } from '@/lib/hooks/common';
import { useGroupLabel } from '@/lib/hooks/units';
import { isHttpUrl } from '@/lib/utils/common/image-url';
import type { UnitRaceGroup } from '@/lib/utils/units/group-units';

export function UnitGroupDialog({
    campaignId,
    group,
    onClose,
}: {
    campaignId: string;
    group: UnitRaceGroup;
    onClose: () => void;
}) {
    const t = useTranslations('units.groupDialog');

    const ta = useTranslations('common.actions');

    const title = useGroupLabel()(group);

    const update = useUpdateCampaignRules(campaignId);

    const { draft, set } = useDraftState({
        name: title,
        icon: group.customIcon ?? '',
    });

    const { name, icon } = draft;

    const begin = useDialogSession();

    const submit = async () => {
        const isCurrent = begin();

        try {
            await update.mutateAsync({
                encounters: {
                    unitGroups: {
                        [group.key]: {
                            name:
                                name.trim() === title
                                    ? group.customName
                                    : name.trim(),
                            icon: icon.trim() || null,
                        },
                    },
                },
            });

            if (isCurrent()) onClose();
        } catch {
            // Keep the form open; the mutation error is shown below.
        }
    };

    return (
        <FormDialog
            dialog={{
                open: true,
                onOpenChange: (open) => !open && onClose(),
                title: t('title'),
                description: t('description'),
                size: 'sm',
            }}
            submit={{
                label: update.isPending ? ta('saving') : ta('save'),
                canSubmit:
                    !!name.trim() && !(!!icon.trim() && !isHttpUrl(icon)),
                pending: update.isPending,
            }}
            cancel={{ label: ta('cancel') }}
            form={{ id: 'unit-group-form', className: 'space-y-4' }}
            onSubmit={submit}
        >
            <FormField label={t('name')} htmlFor="unit-group-name" required>
                <Input
                    id="unit-group-name"
                    value={name}
                    onChange={(event) => set('name', event.target.value)}
                    maxLength={100}
                    required
                />
            </FormField>
            <FormField label={t('icon')} htmlFor="unit-group-icon">
                <div className="flex items-center gap-3">
                    <EntityIcon
                        src={icon.trim() || group.defaultIcon}
                        name={name}
                        className="size-16"
                    />
                    <Input
                        id="unit-group-icon"
                        type="url"
                        value={icon}
                        onChange={(event) => set('icon', event.target.value)}
                        maxLength={2000}
                        placeholder="https://example.com/icon.png"
                    />
                </div>
            </FormField>
            <p className="text-sm text-muted-foreground">{t('iconHint')}</p>
            {update.isError && (
                <p role="alert" className="text-sm text-destructive">
                    {t('saveFailed')}
                </p>
            )}
        </FormDialog>
    );
}
