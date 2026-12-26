'use client';

import { useTranslations } from 'next-intl';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { HudButton } from '@/components/hud';
import { FormField, LabeledInput } from '@/components/ui/labeled-input';
import { Textarea } from '@/components/ui/textarea';
import {
    WORLD_SESSION_COLORS,
    WORLD_SESSION_DESCRIPTION_MAX,
    WORLD_SESSION_NAME_MAX,
} from '@/lib/constants/campaign/world';
import { useGuardedClose } from '@/lib/hooks/common';
import { useSessionForm } from '@/lib/hooks/world';
import { cn } from '@/lib/utils';
import type { WorldSession } from '@/types/campaign/world';

interface Props {
    campaignId: string;
    open: boolean;
    onOpenChange(v: boolean): void;
    session?: WorldSession;
}

// the key remounts the form so every opening starts from a clean state
export function SessionFormDialog(props: Props) {
    return (
        <SessionFormDialogBody
            key={`${props.open}:${props.session?.id}`}
            {...props}
        />
    );
}

function SessionFormDialogBody({
    campaignId,
    open,
    onOpenChange,
    session,
}: Props) {
    const tf = useTranslations('common.form');

    const t = useTranslations('world.sessions');

    const tc = useTranslations('common.actions');

    const { fields, canSubmit, busy, dirty, submit } = useSessionForm({
        campaignId,
        session,
        onDone: () => onOpenChange(false),
    });

    const close = useGuardedClose(dirty, () => onOpenChange(false));

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange: (o) => (o ? onOpenChange(o) : void close()),
                title: session ? t('formEditTitle') : t('formNewTitle'),
                description: t('formDescription'),
            }}
            submit={{
                label: session ? tc('save') : tc('create'),
                canSubmit,
                hint: tf('nameRequired'),
            }}
            cancel={{ label: tc('cancel') }}
            form={{
                id: 'world-session-form',
                className: 'world-fields space-y-3',
            }}
            onSubmit={submit}
        >
            <LabeledInput
                label={t('name')}
                required
                maxLength={WORLD_SESSION_NAME_MAX}
                value={fields.name}
                onChange={(e) => fields.setName(e.target.value)}
            />
            <FormField label={t('description')}>
                <Textarea
                    aria-label={t('description')}
                    maxLength={WORLD_SESSION_DESCRIPTION_MAX}
                    rows={3}
                    value={fields.description}
                    onChange={(e) => fields.setDescription(e.target.value)}
                />
            </FormField>
            <FormField label={t('color')}>
                <div
                    role="radiogroup"
                    aria-label={t('color')}
                    className="flex flex-wrap gap-2"
                >
                    {WORLD_SESSION_COLORS.map((c) => (
                        <HudButton
                            key={c}
                            type="button"
                            role="radio"
                            aria-checked={fields.color === c}
                            aria-label={t('colorOption', { color: c })}
                            className={cn(
                                'size-9 rounded-full border-2 border-transparent pointer-coarse:size-11',
                                fields.color === c &&
                                    'ring-2 ring-offset-2 ring-offset-black'
                            )}
                            style={{ background: c }}
                            onClick={() => fields.setColor(c)}
                        />
                    ))}
                </div>
            </FormField>
            {busy ? <span className="sr-only">{tc('saving')}</span> : null}
        </FormDialog>
    );
}
