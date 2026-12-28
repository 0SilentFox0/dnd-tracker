'use client';

import { type ComponentType, useState } from 'react';
import { useTranslations } from 'next-intl';

import { CharacterPickList } from './CharacterPickList';

import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useRest } from '@/lib/hooks/characters';
import { useCheckedIds } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type { RestKind } from '@/lib/utils/rules/systems/types/rest';
import type { CharacterListItem } from '@/types/characters';

interface RestDialogProps {
    campaignId: string;
    characters: CharacterListItem[];
    kinds: readonly RestKind[];
    /** The system's words on what each rest gives back */
    Note?: ComponentType<{ campaignId: string }>;
    /** The one rest of a base without rests of its own: only mana returns */
    shared?: { session: boolean };
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function RestDialog({
    campaignId,
    characters,
    kinds,
    Note,
    shared,
    open,
    onOpenChange,
}: RestDialogProps) {
    const t = useTranslations('rest.restDialog');

    const rest = useRest(campaignId);

    const [kind, setKind] = useState<RestKind>(kinds[0] ?? 'short');

    const checked = useCheckedIds(characters);

    const { picked } = checked;

    const start = () =>
        void rest
            .mutateOk({ kind, characterIds: [...picked] })
            .then((ok) => ok && onOpenChange(false));

    return (
        <ResponsiveDialog
            hud
            open={open}
            onOpenChange={onOpenChange}
            title={t('title')}
            description={
                shared
                    ? t(shared.session ? 'sharedSession' : 'shared')
                    : Note && <Note campaignId={campaignId} />
            }
            footer={
                <Button
                    type="button"
                    disabled={picked.size === 0 || rest.isPending}
                    onClick={start}
                >
                    {t('start')}
                </Button>
            }
        >
            {kinds.length > 1 && (
                <div className="mb-3 grid grid-cols-2 gap-2">
                    {kinds.map((k) => (
                        <Button
                            key={k}
                            type="button"
                            variant="outline"
                            aria-pressed={kind === k}
                            onClick={() => setKind(k)}
                            className={cn(
                                kind === k &&
                                    'border-hud-accent bg-hud-panel-2'
                            )}
                        >
                            {t(k)}
                        </Button>
                    ))}
                </div>
            )}
            <CharacterPickList characters={characters} checked={checked} />
        </ResponsiveDialog>
    );
}
