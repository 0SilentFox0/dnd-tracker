'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Input } from '@/components/ui/input';
import { LAYER_NAME_MAX } from '@/lib/constants/media/show';

export function LayerNameInput({
    name,
    onRename,
    onClose,
}: {
    name: string;
    onRename(name: string | null): void;
    onClose(): void;
}) {
    const te = useTranslations('showEditor');

    const [draft, setDraft] = useState(name);

    const commit = () => {
        const next = draft.trim();

        if (next !== name) onRename(next || null);

        onClose();
    };

    return (
        <Input
            autoFocus
            aria-label={te('layers.renameLabel')}
            maxLength={LAYER_NAME_MAX}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
                if (e.key === 'Enter') commit();

                if (e.key === 'Escape') onClose();
            }}
            className="h-8 min-w-0 flex-1"
        />
    );
}
