'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { FolderPlus } from 'lucide-react';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { ActionLabel, ICON_ONLY } from '@/components/common/entity/ActionLabel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SPELL_NAME_MAX } from '@/lib/constants/spells/spells';
import { useDialogSession } from '@/lib/hooks/common';
import { useCreateSpellGroup } from '@/lib/hooks/spells';

interface CreateSpellGroupDialogProps {
    campaignId: string;
    onGroupCreated?: (groupId: string) => void;
}

export function CreateSpellGroupDialog({
    campaignId,
    onGroupCreated,
}: CreateSpellGroupDialogProps) {
    const tf = useTranslations('common.form');

    const t = useTranslations('spells.createGroup');

    const ta = useTranslations('common.actions');

    const router = useRouter();

    const createGroup = useCreateSpellGroup(campaignId);

    const [open, setOpen] = useState(false);

    const [name, setName] = useState('');

    const [error, setError] = useState<string | null>(null);

    const begin = useDialogSession(open);

    const handleSubmit = () => {
        if (!name.trim()) return;

        setError(null);

        const isCurrent = begin();

        createGroup.mutate(name.trim(), {
            onSuccess: (group) => {
                router.refresh();

                if (!isCurrent()) return;

                setOpen(false);
                setName('');
                onGroupCreated?.(group.id);
            },
            onError: (err) => {
                if (isCurrent())
                    setError(err instanceof Error ? err.message : t('failed'));
            },
        });
    };

    const handleOpenChange = (next: boolean) => {
        setOpen(next);

        if (!next) {
            setName('');
            setError(null);
        }
    };

    return (
        <>
            <Button
                onClick={() => setOpen(true)}
                variant="outline"
                className={`whitespace-nowrap ${ICON_ONLY}`}
                title={t('trigger')}
            >
                <FolderPlus className="size-4" />
                <ActionLabel>{t('trigger')}</ActionLabel>
            </Button>
            <FormDialog
                dialog={{
                    open,
                    onOpenChange: handleOpenChange,
                    title: t('title'),
                    description: t('description'),
                }}
                submit={{
                    label: createGroup.isPending ? ta('creating') : t('submit'),
                    canSubmit: !!name.trim(),
                    hint: tf('nameRequired'),
                    pending: createGroup.isPending,
                }}
                cancel={{
                    label: ta('cancel'),
                    disabled: createGroup.isPending,
                }}
                form={{ className: 'space-y-4' }}
                onSubmit={handleSubmit}
            >
                <div className="space-y-2">
                    <Label htmlFor="group-name">{t('name')}</Label>
                    <Input
                        id="group-name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={t('placeholder')}
                        required
                        maxLength={SPELL_NAME_MAX}
                    />
                </div>

                {error && (
                    <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                        {error}
                    </div>
                )}
            </FormDialog>
        </>
    );
}
