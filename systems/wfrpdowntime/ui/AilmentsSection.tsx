'use client';

import { useTranslations } from 'next-intl';

import { type AilmentDraft, AilmentsEditor } from './AilmentsEditor';

import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';

export function AilmentsSection({
    value,
    editable,
    dirty,
    pending,
    onChange,
    onSave,
}: {
    value: AilmentDraft[];
    editable: boolean;
    dirty: boolean;
    pending: boolean;
    onChange(next: AilmentDraft[]): void;
    onSave(): void;
}) {
    const t = useTranslations('wfrpDowntime');

    const invalid = value.some(
        (a) =>
            !a.label.trim() ||
            !Number.isInteger(a.daysLeft) ||
            a.daysLeft < 1 ||
            a.daysLeft > 365
    );

    return (
        <HudSection title={t('tab.ailmentsTitle')}>
            <AilmentsEditor
                value={value}
                editable={editable}
                onChange={onChange}
            />
            {editable && dirty && (
                <Button
                    type="button"
                    size="sm"
                    className="mt-2"
                    disabled={pending || invalid}
                    onClick={onSave}
                >
                    {t('tab.save')}
                </Button>
            )}
        </HudSection>
    );
}
