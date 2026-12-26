'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';

import { withAbilityErrors } from './save-label';

import { Button } from '@/components/ui/button';
import { useTranslator } from '@/lib/i18n/react/use-translator';

interface AbilityFormActionsProps {
    formId: string;
    cancel?: { href: string } | { onClick: () => void };
    isSaving: boolean;
    abilities: { valid: boolean; errors: number };
    labels: { submit: string; saving: string; cancel?: string };
    trailing?: ReactNode;
}

export function AbilityFormActions({
    formId,
    cancel,
    isSaving,
    abilities,
    labels,
    trailing,
}: AbilityFormActionsProps) {
    const ta = useTranslator('abilityEditor');

    return (
        <>
            {!cancel ? null : 'href' in cancel ? (
                <Button type="button" variant="outline" asChild>
                    <Link href={cancel.href}>{labels.cancel}</Link>
                </Button>
            ) : (
                <Button
                    type="button"
                    variant="outline"
                    onClick={cancel.onClick}
                >
                    {labels.cancel}
                </Button>
            )}
            <Button
                type="submit"
                form={formId}
                disabled={isSaving || !abilities.valid}
            >
                {isSaving
                    ? labels.saving
                    : withAbilityErrors(labels.submit, abilities.errors, ta)}
            </Button>
            {trailing}
        </>
    );
}
