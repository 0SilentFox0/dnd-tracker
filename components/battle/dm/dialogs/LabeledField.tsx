import type { ReactNode } from 'react';

import { Label } from '@/components/ui/label';

/** A caption over a control, which takes the same text as its accessible name */
export function LabeledField({
    label,
    children,
}: {
    label: string;
    children: (label: string) => ReactNode;
}) {
    return (
        <div className="space-y-2">
            <Label>{label}</Label>
            {children(label)}
        </div>
    );
}
