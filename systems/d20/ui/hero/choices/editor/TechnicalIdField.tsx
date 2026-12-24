'use client';

import { useTranslations } from 'next-intl';

import { Disclosure } from '@/components/ui/disclosure';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** The stable id of a choice or an option, folded away */
export function TechnicalIdField({
    id,
    value,
    labels,
    onChange,
}: {
    id: string;
    value: string;
    labels: { name: string; hint: string };
    onChange: (next: string) => void;
}) {
    const t = useTranslations('choices');

    return (
        <Disclosure
            className="rounded-lg border border-hud-line/30 px-3 py-2 text-sm"
            triggerClassName="text-hud-muted"
            summary={t('header.technical')}
        >
            <div className="mt-2 w-56 space-y-1">
                <Label htmlFor={id}>{labels.name}</Label>
                <Input
                    id={id}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                />
                <p className="text-xs text-hud-muted">{labels.hint}</p>
            </div>
        </Disclosure>
    );
}
