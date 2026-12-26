'use client';

import type { FormEvent } from 'react';
import { useTranslations } from 'next-intl';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { type ApiTokenScope, tokenScopeKey } from '@/lib/constants/platform/ai';

export const API_TOKEN_FORM_ID = 'api-token-form';

export function ApiTokenForm({
    scopes,
    name,
    selected,
    onSubmit,
}: {
    scopes: readonly ApiTokenScope[];
    name: { value: string; set: (name: string) => void };
    selected: {
        value: ApiTokenScope[];
        toggle: (scope: ApiTokenScope, on: boolean) => void;
    };
    onSubmit: (e: FormEvent) => void;
}) {
    const t = useTranslations('ai');

    return (
        <form
            id={API_TOKEN_FORM_ID}
            onSubmit={onSubmit}
            className="space-y-1"
        >
            <Label
                variant="plain"
                htmlFor="api-token-name"
                className="text-sm text-hud-muted"
            >
                {t('tokens.dialog.name')}
            </Label>
            <Input
                id="api-token-name"
                value={name.value}
                onChange={(e) => name.set(e.target.value)}
                maxLength={60}
                autoComplete="off"
            />
            <fieldset className="space-y-2 pt-2">
                <legend className="text-sm text-hud-muted">
                    {t('tokens.dialog.scopes')}
                </legend>
                {scopes.map((scope) => (
                    <Label
                        variant="plain"
                        key={scope}
                        className="flex items-center gap-2 text-sm text-hud-ink"
                    >
                        <Checkbox
                            checked={selected.value.includes(scope)}
                            onCheckedChange={(on) =>
                                selected.toggle(scope, on === true)
                            }
                            aria-label={t(
                                `tokenScopes.${tokenScopeKey(scope)}`
                            )}
                        />
                        {t(`tokenScopes.${tokenScopeKey(scope)}`)}
                    </Label>
                ))}
            </fieldset>
        </form>
    );
}
