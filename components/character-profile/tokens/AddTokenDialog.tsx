'use client';

import { useTranslations } from 'next-intl';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { HudButton } from '@/components/hud';
import { Input } from '@/components/ui/input';
import { TOKEN_COLORS, TOKEN_LABEL_MAX } from '@/lib/constants/characters';
import { useDraftState } from '@/lib/hooks/common';
import type { CreateTokenInput } from '@/lib/schemas/characters/tokens';
import { cn } from '@/lib/utils';
import type { TokenColor } from '@/types/characters/tokens';

export const TOKEN_DOT: Record<TokenColor, string> = {
    red: 'bg-red-600',
    green: 'bg-emerald-600',
};

interface AddTokenDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmit: (input: CreateTokenInput) => Promise<boolean>;
    isPending: boolean;
}

const INITIAL = { color: 'green' as TokenColor, label: '' };

export function AddTokenDialog({
    open,
    onOpenChange,
    onSubmit,
    isPending,
}: AddTokenDialogProps) {
    const tf = useTranslations('common.form');

    const t = useTranslations('characterProfile.tokens');

    const { draft, set } = useDraftState(INITIAL);

    const { color, label } = draft;

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange,
                title: t('giveTitle'),
            }}
            submit={{
                label: t('give'),
                canSubmit: !!label.trim(),
                hint: tf('nameRequired'),
                pending: isPending,
            }}
            form={{ id: 'add-token-form' }}
            onSubmit={async () => {
                if (!label.trim()) return;

                if (await onSubmit({ color, label: label.trim() })) {
                    set('label', '');
                    onOpenChange(false);
                }
            }}
        >
            <div
                className="flex gap-2"
                role="group"
                aria-label={t('colorLabel')}
            >
                {TOKEN_COLORS.map((c) => (
                    <HudButton
                        key={c}
                        type="button"
                        aria-pressed={color === c}
                        onClick={() => set('color', c)}
                        className={cn(
                            'flex h-11 flex-1 items-center justify-center gap-2 rounded-sm border border-hud-raised text-sm',
                            color === c && 'border-hud-accent text-hud-ink'
                        )}
                    >
                        <span
                            className={cn('size-3 rounded-full', TOKEN_DOT[c])}
                        />
                        {t(`colors.${c}`)}
                    </HudButton>
                ))}
            </div>
            <Input
                aria-label={t('labelField')}
                maxLength={TOKEN_LABEL_MAX}
                value={label}
                onChange={(e) => set('label', e.target.value)}
                className="h-11"
                autoFocus
            />
        </FormDialog>
    );
}
