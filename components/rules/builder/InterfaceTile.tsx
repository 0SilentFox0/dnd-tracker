'use client';

import { useId } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { type LucideIcon, Map as MapIcon, Swords } from 'lucide-react';

import { useRulesBuilder } from './builder-context';

import {
    ART_CARD_HINT_CLASS,
    ART_CARD_TITLE_CLASS,
    ART_FRAME_CLASS,
} from '@/components/hud/art-card-classes';
import { ArtBackdrop } from '@/components/hud/ArtCard';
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

function EditorEntry({
    href,
    icon: Icon,
    words,
}: {
    href: string;
    icon: LucideIcon;
    words: { name: string; line: string };
}) {
    return (
        <Link
            href={href}
            className="ds-interactive flex min-h-11 w-full items-center gap-3 rounded-lg border border-hud-accent/40 bg-hud-panel px-3 py-2 transition-colors hover:border-hud-accent focus-visible:outline-2 focus-visible:outline-hud-accent lg:w-64 xl:w-80 xl:gap-4 xl:px-5 xl:py-4"
        >
            <Icon
                aria-hidden
                className="size-6 shrink-0 text-hud-accent-fg xl:size-10"
            />
            <span className="min-w-0 flex-1">
                <span
                    className={cn(
                        ART_CARD_TITLE_CLASS,
                        'block max-xl:text-base max-xl:font-semibold'
                    )}
                >
                    {words.name}
                </span>
                <span className="block text-sm text-hud-muted">
                    {words.line}
                </span>
            </span>
        </Link>
    );
}

/** Both layout editors; not a rules group, so it has no sections */
export function InterfaceTile() {
    const { campaignId } = useRulesBuilder();

    const text = useInterfaceTileText();

    const id = useId();

    return (
        <div className="@container">
            <section
                aria-labelledby={id}
                data-slot="rules-interface"
                className={cn(
                    ART_FRAME_CLASS,
                    // xl: as high as a group tile, a third of the row less two gaps at 4:9
                    'relative flex flex-col gap-4 py-4 pr-4 pl-[30%] sm:pl-[24%] lg:flex-row lg:items-center xl:min-h-[calc((100cqw-2rem)*0.148148)] xl:flex-col xl:items-stretch xl:justify-between xl:pl-[26%]'
                )}
            >
                <ArtBackdrop
                    image={{
                        src: '/bg/citadel-1672.webp',
                        sizes: '(min-width: 1280px) 500px, 34vw',
                    }}
                    className="w-[34%] sm:w-[28%] xl:w-[30%]"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1 xl:flex-none">
                    <h2 id={id} className={ART_CARD_TITLE_CLASS}>
                        {text.title}
                    </h2>
                    <p className={ART_CARD_HINT_CLASS}>{text.hint}</p>
                </div>
                <ul className="flex flex-col gap-3 sm:flex-row xl:gap-4 xl:self-end">
                    {EDITORS.map((editor) => (
                        <li
                            key={editor.screen}
                            className="flex min-w-0 sm:flex-1"
                        >
                            <EditorEntry
                                href={`/campaigns/${campaignId}/${editor.path}`}
                                icon={editor.icon}
                                words={text.screens[editor.screen]}
                            />
                        </li>
                    ))}
                </ul>
            </section>
        </div>
    );
}
