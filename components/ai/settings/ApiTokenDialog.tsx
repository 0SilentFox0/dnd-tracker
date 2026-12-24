'use client';

import { type FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { type ApiTokenScope, tokenScopeKey } from '@/lib/constants/ai';
import { useCopyToClipboard } from '@/lib/hooks/common';
import type { CreateApiTokenInput, CreatedApiToken } from '@/types/ai';

export function ApiTokenDialog({
    open,
    scopes,
    created,
    actions,
}: {
    open: boolean;
    scopes: readonly ApiTokenScope[];
    created: CreatedApiToken | null;
    actions: {
        onCreate: (
            input: CreateApiTokenInput
        ) => Promise<CreatedApiToken | null>;
        onCreated: (token: CreatedApiToken) => void;
        onClose: () => void;
    };
}) {
    const t = useTranslations('ai');

    const tc = useTranslations('common');

    const initialScopes = scopes.slice(0, 1);

    const { copy } = useCopyToClipboard();

    const [name, setName] = useState('');

    const [pending, setPending] = useState(false);

    const [selected, setSelected] = useState<ApiTokenScope[]>(initialScopes);

    const close = () => {
        setName('');
        setSelected(initialScopes);
        actions.onClose();
    };

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        setPending(true);

        const result = await actions.onCreate({
            name: name.trim(),
            scopes: selected,
        });

        setPending(false);

        if (result) actions.onCreated(result);
    };

    return (
        <ResponsiveDialog
            hud
            open={open}
            onOpenChange={(next) => !next && close()}
            title={
                created
                    ? t('tokens.dialog.createdTitle')
                    : t('tokens.dialog.newTitle')
            }
            description={
                created
                    ? t('tokens.dialog.createdDescription')
                    : t('tokens.dialog.newDescription')
            }
            footer={
                created ? (
                    <>
                        <Button
                            variant="ghost"
                            onClick={() => void copy(created.token)}
                        >
                            {t('tokens.dialog.copy')}
                        </Button>
                        <Button onClick={close}>
                            {t('tokens.dialog.done')}
                        </Button>
                    </>
                ) : (
                    <Button
                        type="submit"
                        form="api-token-form"
                        disabled={
                            pending || !name.trim() || selected.length === 0
                        }
                    >
                        {tc('actions.create')}
                    </Button>
                )
            }
        >
            {created ? (
                <code className="block rounded-lg bg-hud-panel p-3 text-sm break-all text-hud-ink">
                    {created.token}
                </code>
            ) : (
                <form
                    id="api-token-form"
                    onSubmit={(e) => void submit(e)}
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
                        value={name}
                        onChange={(e) => setName(e.target.value)}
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
                                    checked={selected.includes(scope)}
                                    onCheckedChange={(on) =>
                                        setSelected((prev) =>
                                            on === true
                                                ? [...prev, scope]
                                                : prev.filter(
                                                      (s) => s !== scope
                                                  )
                                        )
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
            )}
        </ResponsiveDialog>
    );
}
