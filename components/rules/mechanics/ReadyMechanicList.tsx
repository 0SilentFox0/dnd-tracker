'use client';

import { useTranslations } from 'next-intl';
import { Copy, Pencil, RotateCcw } from 'lucide-react';

import { MechanicRow } from './MechanicRow';

import { HudIconButton } from '@/components/hud';
import { useConfirm } from '@/lib/hooks/common';
import type { useCustomMechanics } from '@/lib/hooks/mechanics';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';

export function ReadyMechanicList({
    mechanics,
}: {
    mechanics: ReturnType<typeof useCustomMechanics>;
}) {
    const t = useTranslations('rules.customMechanics');

    const confirm = useConfirm();

    const { ready, canAdd, nameOf, actions } = mechanics;

    const restore = async (mechanic: CustomMechanic) => {
        const ok = await confirm({
            title: t('restoreTitle', { name: nameOf(mechanic) }),
            destructive: true,
        });

        if (ok) actions.restore(mechanic);
    };

    return (
        <ul className="space-y-1">
            {ready.map(({ mechanic, modified }) => {
                const name = nameOf(mechanic);

                return (
                    <MechanicRow
                        key={mechanic.id}
                        mechanic={mechanic}
                        mechanics={mechanics}
                    >
                        <HudIconButton
                            aria-label={t('edit', { name })}
                            onClick={() => actions.select(mechanic.id)}
                        >
                            <Pencil aria-hidden className="size-4" />
                        </HudIconButton>
                        <HudIconButton
                            aria-label={t('copy', { name })}
                            disabled={!canAdd}
                            onClick={() => actions.copy(mechanic)}
                        >
                            <Copy aria-hidden className="size-4" />
                        </HudIconButton>
                        {modified && (
                            <HudIconButton
                                aria-label={t('restore', { name })}
                                onClick={() => void restore(mechanic)}
                            >
                                <RotateCcw aria-hidden className="size-4" />
                            </HudIconButton>
                        )}
                    </MechanicRow>
                );
            })}
        </ul>
    );
}
