'use client';

import { useId } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Map as MapIcon, Swords } from 'lucide-react';

import { useRulesBuilder } from './builder-context';

import {
    ART_CARD_HINT_CLASS,
    ART_CARD_TITLE_CLASS,
    ART_FRAME_CLASS,
} from '@/components/hud/art-card-classes';
import { ArtBackdrop } from '@/components/hud/ArtCard';
import { HudPill } from '@/components/hud/page';
import { useLoadedUiLayout } from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';

const EDITORS = [
    { screen: 'battle', path: 'dm/interface', icon: Swords },
    { screen: 'world', path: 'dm/world/interface', icon: MapIcon },
] as const;

/** The tile's words, also what the rules search looks through */
export function useInterfaceTileText() {
    const t = useTranslations('rulesBuilder.builder.interface');

    return {
        title: t('title'),
        hint: t('hint'),
        screens: {
            battle: { name: t('battle'), line: t('battleHint') },
            world: { name: t('world'), line: t('worldHint') },
        },
    };
}

/** Both layout editors; not a rules group, so it has no sections */
export function InterfaceTile() {
    const { campaignId } = useRulesBuilder();

    const t = useTranslations('rulesBuilder.page');

    const text = useInterfaceTileText();

    const layout = useLoadedUiLayout(campaignId)?.layout;

    const id = useId();

    return (
        <section
            aria-labelledby={id}
            data-slot="rules-interface"
            className={cn(
                ART_FRAME_CLASS,
                'relative flex flex-col gap-4 py-4 pr-4 pl-[30%] sm:pl-[24%] lg:flex-row lg:items-center xl:pl-[20%]'
            )}
        >
            <ArtBackdrop
                image={{
                    src: '/bg/citadel-1672.webp',
                    sizes: '(min-width: 1280px) 400px, 34vw',
                }}
                className="w-[34%] sm:w-[28%] xl:w-[24%]"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h2 id={id} className={ART_CARD_TITLE_CLASS}>
                    {text.title}
                </h2>
                <p className={ART_CARD_HINT_CLASS}>{text.hint}</p>
            </div>
            <ul className="flex flex-col gap-3 sm:flex-row">
                {EDITORS.map(({ screen, path, icon: Icon }) => (
                    <li key={screen} className="flex min-w-0 sm:flex-1">
                        <Link
                            href={`/campaigns/${campaignId}/${path}`}
                            className="ds-interactive flex min-h-11 w-full items-center gap-3 rounded-lg border border-hud-accent/40 bg-hud-panel px-3 py-2 transition-colors hover:border-hud-accent focus-visible:outline-2 focus-visible:outline-hud-accent lg:w-64"
                        >
                            <Icon
                                aria-hidden
                                className="size-6 shrink-0 text-hud-accent-fg"
                            />
                            <span className="min-w-0 flex-1">
                                <span className="block font-semibold text-hud-ink">
                                    {text.screens[screen].name}
                                </span>
                                <span className="block text-sm text-hud-muted">
                                    {text.screens[screen].line}
                                </span>
                            </span>
                            {layout?.[screen] && (
                                <HudPill tone="accent">{t('changed')}</HudPill>
                            )}
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}
