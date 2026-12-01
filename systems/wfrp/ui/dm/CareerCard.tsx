'use client';

import { useTranslations } from 'next-intl';
import { Edit, Trash2 } from 'lucide-react';

import { HudPanel } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import type { CareerData } from '@/systems/wfrp/rules/careers/types';

export function CareerCard({
    career,
    canEdit,
    onOpen,
    onDelete,
}: {
    career: CareerData;
    canEdit: boolean;
    onOpen(): void;
    onDelete(): void;
}) {
    const tc = useTranslations('common.actions');

    return (
        <HudPanel className="flex flex-col gap-2">
            <h3 className="hud-sc truncate text-lg text-hud-ink">
                {career.name}
            </h3>
            <p className="text-xs text-hud-muted">
                {career.tiers.map((tier) => tier.name).join(' › ')}
            </p>
            {canEdit && (
                <div className="mt-auto flex gap-2">
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        onClick={onOpen}
                    >
                        <Edit className="mr-1 h-4 w-4" />
                        {tc('edit')}
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="min-w-11"
                        aria-label={tc('delete')}
                        onClick={onDelete}
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>
                </div>
            )}
        </HudPanel>
    );
}
