'use client';

import { useTranslations } from 'next-intl';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { ColorField } from '@/components/common/fields/ColorField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/labeled-input';
import {
    SPELL_GROUP_FALLBACK_COLOR,
    SPELL_GROUP_ICON_KEYS,
} from '@/lib/constants/spell-groups';
import { useDraftState, useNotify } from '@/lib/hooks/common';
import { useUpdateSpellGroup } from '@/lib/hooks/spells';
import { cn } from '@/lib/utils';
import { getSpellGroupIcon } from '@/lib/utils/spells/spell-icons';
import type { SpellGroup } from '@/types/spells';

interface SpellGroupDialogProps {
    campaignId: string;
    group: SpellGroup;
    onOpenChange: (open: boolean) => void;
}

export function SpellGroupDialog({
    campaignId,
    group,
    onOpenChange,
}: SpellGroupDialogProps) {
    const tf = useTranslations('common.form');

    const t = useTranslations('spells.groupDialog');

    const ta = useTranslations('common.actions');

    const notify = useNotify();

    const update = useUpdateSpellGroup(campaignId);

    const { draft, set } = useDraftState({
        name: group.name,
        color: group.color ?? SPELL_GROUP_FALLBACK_COLOR,
        icon: group.icon ?? (null as string | null),
    });

    const { name, color, icon } = draft;

    const submit = async () => {
        try {
            await update.mutateAsync({
                groupId: group.id,
                name: name.trim(),
                color,
                icon,
            });
            onOpenChange(false);
        } catch (error) {
            console.error('Error updating spell group:', error);
            void notify(
                error instanceof Error ? error.message : t('saveFailed')
            );
        }
    };

    return (
        <FormDialog
            dialog={{
                open: true,
                onOpenChange,
                title: t('title'),
                description: t('description'),
                size: 'sm',
            }}
            submit={{
                label: update.isPending ? ta('saving') : ta('save'),
                canSubmit: !!name.trim(),
                hint: tf('nameRequired'),
                pending: update.isPending,
            }}
            cancel={{ label: ta('cancel') }}
            form={{ id: 'spell-group-form', className: 'space-y-4' }}
            onSubmit={submit}
        >
            <FormField label={t('name')} htmlFor="spell-group-name" required>
                <Input
                    id="spell-group-name"
                    value={name}
                    onChange={(e) => set('name', e.target.value)}
                    required
                />
            </FormField>
            <ColorField
                id="spell-group-color"
                label={t('color')}
                value={color}
                onChange={(v) => set('color', v)}
            />
            <FormField label={t('icon')} htmlFor="spell-group-icon">
                <div className="flex gap-2">
                    {SPELL_GROUP_ICON_KEYS.map((key) => {
                        const Icon = getSpellGroupIcon({ icon: key });

                        return (
                            <Button
                                key={key}
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label={key}
                                aria-pressed={icon === key}
                                className={cn(
                                    icon === key &&
                                        'border-primary bg-primary/20'
                                )}
                                onClick={() => set('icon', key)}
                            >
                                <Icon className="h-4 w-4" />
                            </Button>
                        );
                    })}
                </div>
            </FormField>
        </FormDialog>
    );
}
