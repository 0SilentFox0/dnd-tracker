'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { ApiTokenCard } from './ApiTokenCard';
import { ApiTokenDialog } from './ApiTokenDialog';

import { Button } from '@/components/ui/button';
import type { ApiTokenScope } from '@/lib/constants/platform/ai';
import { useConfirm } from '@/lib/hooks/common';
import type {
    ApiTokenSummary,
    CreateApiTokenInput,
    CreatedApiToken,
} from '@/types/ai';

interface ApiTokenListActions {
    onCreate: (input: CreateApiTokenInput) => Promise<CreatedApiToken | null>;
    onRevoke: (id: string) => void;
    onRotate: (id: string) => Promise<CreatedApiToken | null>;
}

interface ApiTokenListProps {
    campaignId?: string;
    tokens: ApiTokenSummary[];
    scopes: readonly ApiTokenScope[];
    actions: ApiTokenListActions;
}

export function ApiTokenList({
    campaignId,
    tokens,
    scopes,
    actions,
}: ApiTokenListProps) {
    const t = useTranslations('ai');

    const confirm = useConfirm();

    const [open, setOpen] = useState(false);

    const [created, setCreated] = useState<CreatedApiToken | null>(null);

    const rotate = async (token: ApiTokenSummary) => {
        const result = await actions.onRotate(token.id);

        if (result) {
            setCreated(result);
            setOpen(true);
        }
    };

    const revoke = async (token: ApiTokenSummary) => {
        const ok = await confirm({
            title: t('tokens.revokeConfirm.title'),
            description: t('tokens.revokeConfirm.description', {
                name: token.name,
            }),
            confirmLabel: t('tokens.revoke'),
            destructive: true,
        });

        if (ok) actions.onRevoke(token.id);
    };

    return (
        <div className="space-y-3">
            {tokens.map((token) => (
                <ApiTokenCard
                    key={token.id}
                    campaignId={campaignId}
                    token={token}
                    onRotate={() => void rotate(token)}
                    onRevoke={() => void revoke(token)}
                />
            ))}
            <Button onClick={() => setOpen(true)}>{t('tokens.create')}</Button>
            <ApiTokenDialog
                open={open}
                scopes={scopes}
                created={created}
                actions={{
                    onCreate: actions.onCreate,
                    onCreated: setCreated,
                    onClose: () => {
                        setOpen(false);
                        setCreated(null);
                    },
                }}
            />
        </div>
    );
}
