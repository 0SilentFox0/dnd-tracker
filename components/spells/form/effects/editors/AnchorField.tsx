'use client';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/react/use-translator';

const ANCHORS = ['aim', 'caster', 'target'] as const;

type Anchor = (typeof ANCHORS)[number];

/** Where a placed area is centred */
export function AnchorField({
    id,
    label,
    value,
    onChange,
}: {
    id: string;
    label: string;
    value: Anchor;
    onChange: (at: Anchor) => void;
}) {
    const t = useTranslator('editors');

    return (
        <div className="col-span-3 min-w-0 space-y-1">
            <Label htmlFor={id} className="text-xs text-muted-foreground">
                {label}
            </Label>
            <SelectField
                id={id}
                value={value}
                options={ANCHORS.map((anchor) => ({
                    value: anchor,
                    label: t(`spellEffects.options.at.${anchor}`),
                }))}
                onValueChange={(at) => onChange(at as Anchor)}
            />
        </div>
    );
}
