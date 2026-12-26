'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { MechanicRow } from './MechanicRow';
import { ReadyMechanicList } from './ReadyMechanicList';

import { Button } from '@/components/ui/button';
import type { useCustomMechanics } from '@/lib/hooks/mechanics';

function GroupTitle({ children }: { children: string }) {
    return <h3 className="hud-sc text-sm text-hud-soft">{children}</h3>;
}

export function MechanicList({
    mechanics,
}: {
    mechanics: ReturnType<typeof useCustomMechanics>;
}) {
    const t = useTranslations('rules.customMechanics');

    const { ready, own, canAdd, templates, actions } = mechanics;

    const [picking, setPicking] = useState(false);

    return (
        <div className="space-y-4">
            {ready.length > 0 && (
                <div className="space-y-2">
                    <GroupTitle>{t('ready')}</GroupTitle>
                    <ReadyMechanicList mechanics={mechanics} />
                </div>
            )}
            <div className="space-y-2">
                <GroupTitle>{t('yours')}</GroupTitle>
                {own.length > 0 ? (
                    <ul className="space-y-1">
                        {own.map((mechanic) => (
                            <MechanicRow
                                key={mechanic.id}
                                mechanic={mechanic}
                                mechanics={mechanics}
                            />
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-hud-muted">{t('noneYet')}</p>
                )}
                {picking && canAdd ? (
                    <div className="flex flex-wrap gap-2">
                        {templates.map((id) => (
                            <Button
                                key={id}
                                type="button"
                                variant="outline"
                                size="tile"
                                onClick={() => {
                                    actions.add(id);
                                    setPicking(false);
                                }}
                            >
                                <span>{t(`templates.${id}`)}</span>
                                <span className="text-xs font-normal text-hud-muted">
                                    {t(`templateHints.${id}`)}
                                </span>
                            </Button>
                        ))}
                    </div>
                ) : (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!canAdd}
                        onClick={() => setPicking(true)}
                    >
                        <Plus aria-hidden />
                        {t('add')}
                    </Button>
                )}
            </div>
        </div>
    );
}
