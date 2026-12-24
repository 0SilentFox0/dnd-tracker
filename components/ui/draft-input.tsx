'use client';

import { type ComponentProps, useState } from 'react';

import { Input } from '@/components/ui/input';

type DraftInputProps = Omit<
    ComponentProps<typeof Input>,
    'value' | 'defaultValue' | 'onChange'
> & {
    value: string;
    onChange: (text: string) => void;
};

/** For values parsed from text on every keystroke: the typed text stays as it is until blur, so a comma or a space is not lost. */
export function DraftInput({
    value,
    onChange,
    onBlur,
    ...props
}: DraftInputProps) {
    const [draft, setDraft] = useState<string | null>(null);

    return (
        <Input
            {...props}
            value={draft ?? value}
            onChange={(e) => {
                setDraft(e.target.value);
                onChange(e.target.value);
            }}
            onBlur={(e) => {
                setDraft(null);
                onBlur?.(e);
            }}
        />
    );
}
