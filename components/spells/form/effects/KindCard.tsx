'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { SelectField, type SelectOption } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/react/use-translator';

/** The frame of a spell-only effect: its kind, its removal and the fields under them */
export function KindCard({
    testId,
    kind,
    onRemove,
    children,
}: {
    testId: string;
    kind: {
        value: string;
        options: SelectOption[];
        onChange: (kind: string) => void;
    };
    onRemove?: () => void;
    children: ReactNode;
}) {
    const t = useTranslator('editors');

    const ta = useTranslations('abilities.effect');

    return (
        <div
            className="space-y-2 rounded-lg border bg-muted/30 p-2"
            data-testid={testId}
        >
            <div className="flex items-start gap-2">
                <div className="flex-1">
                    <SelectField
                        aria-label={ta('kind')}
                        value={kind.value}
                        options={kind.options}
                        onValueChange={kind.onChange}
                    />
                </div>
                <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={onRemove}
                    disabled={!onRemove}
                    aria-label={t('spellEffects.delete')}
                >
                    <X className="h-4 w-4" />
                </Button>
            </div>
            {children}
        </div>
    );
}
