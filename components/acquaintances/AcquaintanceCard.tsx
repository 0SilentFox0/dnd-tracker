'use client';

import { Lock } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';

import { AcquaintanceNoteEditor } from './AcquaintanceNoteEditor';

import { EntityIcon } from '@/components/common/entity/EntityIcon';
import { NewPill } from '@/components/common/entity/NewPill';
import { HudCard, HudPill } from '@/components/hud/page';
import type { AcquaintanceView } from '@/types/acquaintances';

interface Flags {
    isDM: boolean;
    isDemo?: boolean;
    isNew: boolean;
    focused: boolean;
}

export function AcquaintanceCard({
    campaignId,
    item,
    flags,
}: {
    campaignId: string;
    item: AcquaintanceView;
    flags: Flags;
}) {
    const t = useTranslations('acquaintances');

    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (flags.focused)
            ref.current?.scrollIntoView({
                block: 'center',
                behavior: 'smooth',
            });
    }, [flags.focused]);

    const own = item.notes.find((n) => n.own);

    const others = item.notes.filter((n) => !n.own);

    return (
        <div ref={ref} id={`acquaintance-${item.id}`} className="scroll-mt-20">
            <HudCard
                tone={
                    flags.focused ? 'active' : item.hidden ? 'muted' : 'default'
                }
                className="space-y-3"
            >
                <div className="flex items-center gap-3">
                    <EntityIcon
                        src={item.avatarUrl}
                        name={item.name}
                        size={48}
                        className="size-12 rounded-lg"
                    />
                    <h2 className="hud-sc min-w-0 flex-1 truncate text-lg text-hud-ink">
                        {item.name}
                    </h2>
                    {flags.isNew && <NewPill />}
                    {item.hidden && (
                        <HudPill tone="meta">{t('card.hidden')}</HudPill>
                    )}
                </div>
                {item.description && (
                    <p className="text-sm whitespace-pre-wrap">
                        {item.description}
                    </p>
                )}
                {flags.isDM && item.dmNote && (
                    <div className="space-y-1 rounded-md border border-hud-rule p-2 text-sm">
                        <p className="flex items-center gap-1 text-xs font-semibold text-hud-muted">
                            <Lock className="size-3" aria-hidden />
                            {t('card.dmOnly')}
                        </p>
                        <p className="whitespace-pre-wrap">{item.dmNote}</p>
                    </div>
                )}
                {item.entries.length > 0 && (
                    <ul className="space-y-1 text-sm">
                        {item.entries.map((e) => (
                            <li
                                key={e.id}
                                className={e.hidden ? 'opacity-60' : undefined}
                            >
                                {e.text}
                                {e.hidden && (
                                    <span className="text-xs text-hud-muted">
                                        {' '}
                                        · {t('card.entryHidden')}
                                    </span>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
                {flags.isDM && others.length > 0 && (
                    <ul className="space-y-1 border-t border-hud-rule pt-2 text-sm">
                        {others.map((n) => (
                            <li key={n.id}>
                                <span className="font-semibold text-hud-ink">
                                    {n.authorName}
                                </span>
                                <p className="whitespace-pre-wrap">{n.text}</p>
                            </li>
                        ))}
                    </ul>
                )}
                {!flags.isDemo && (
                    <AcquaintanceNoteEditor
                        campaignId={campaignId}
                        acquaintanceId={item.id}
                        initial={own?.text ?? ''}
                    />
                )}
            </HudCard>
        </div>
    );
}
