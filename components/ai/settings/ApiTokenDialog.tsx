'use client';

import { type FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';

import { API_TOKEN_FORM_ID, ApiTokenForm } from './ApiTokenForm';

import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type { ApiTokenScope } from '@/lib/constants/platform/ai';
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
                        form={API_TOKEN_FORM_ID}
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
                <ApiTokenForm
                    scopes={scopes}
                    name={{ value: name, set: setName }}
                    selected={{
                        value: selected,
                        toggle: (scope, on) =>
                            setSelected((prev) =>
                                on
                                    ? [...prev, scope]
                                    : prev.filter((s) => s !== scope)
                            ),
                    }}
                    onSubmit={(e) => void submit(e)}
                />
            )}
        </ResponsiveDialog>
    );
}
