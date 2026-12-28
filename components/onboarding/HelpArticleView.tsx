import { type CSSProperties, Fragment, type ReactNode } from 'react';

import '@/components/help/ornament/help.css';
import { HelpKeys } from '@/components/help/HelpKeys';
import { HelpLink } from '@/components/help/HelpLink';
import { HelpShot } from '@/components/help/HelpShot';
import { HelpMedallion } from '@/components/help/ornament/HelpMedallion';
import type { Translator } from '@/lib/i18n/translate/translator';
import { shotMetaOf, shownWidth } from '@/lib/onboarding/help/shot-meta';
import type { HelpArticleDef, HelpBlockDef } from '@/lib/onboarding/types';
import { cn } from '@/lib/utils';

function Block({
    block,
    base,
    t,
    inWindow,
}: {
    block: HelpBlockDef;
    base: string;
    t: Translator;
    inWindow: boolean;
}) {
    if (block.kind === 'p') return <p>{t(base)}</p>;

    if (block.kind === 'shot') {
        const meta = shotMetaOf(block.id);

        return meta ? (
            <HelpShot
                shot={{ id: block.id, meta, caption: t(base) }}
                inWindow={inWindow}
            />
        ) : null;
    }

    if (block.kind === 'keys')
        return (
            <HelpKeys
                rows={block.keys.map((chord, k) => ({
                    chord,
                    label: t(`${base}.i${k}`),
                }))}
            />
        );

    if (block.kind === 'list') {
        return (
            <ul className="help-list space-y-0.5">
                {Array.from({ length: block.count }, (_, k) => (
                    <li key={k}>{t(`${base}.i${k}`)}</li>
                ))}
            </ul>
        );
    }

    return (
        <HelpLink
            href={block.href}
            className="inline-block text-(--help-title) underline underline-offset-4"
        >
            {t(base)}
        </HelpLink>
    );
}

interface PlacedBlock {
    block: HelpBlockDef;
    index: number;
}

/** Each run of shots goes with the text before it, to stand beside it when there is room */
function groupBlocks(blocks: HelpBlockDef[]) {
    const groups: {
        text: PlacedBlock[];
        shots: PlacedBlock[];
        after: PlacedBlock[];
    }[] = [];

    blocks.forEach((block, index) => {
        // not captured yet: the text around it stays one column
        if (block.kind === 'shot' && !shotMetaOf(block.id)) return;

        const last = groups.at(-1);

        if (block.kind === 'shot') {
            if (last) last.shots.push({ block, index });
            else
                groups.push({
                    text: [],
                    shots: [{ block, index }],
                    after: [],
                });
        } else if (last && !last.shots.length) {
            last.text.push({ block, index });
        } else {
            groups.push({ text: [{ block, index }], shots: [], after: [] });
        }
    });

    // text that closes a section stays in the column, not under the shots
    const [beside, closing] = groups.slice(-2);

    if (closing && !closing.shots.length && beside.text.length) {
        beside.after = closing.text;
        groups.pop();
    }

    return groups.map((group) => ({
        ...group,
        shotWidth: Math.max(
            0,
            ...group.shots.map(({ block }) => {
                const meta =
                    block.kind === 'shot' ? shotMetaOf(block.id) : undefined;

                return meta ? shownWidth(meta) : 0;
            })
        ),
    }));
}

function Group({
    group: { text, shots, after, shotWidth },
    heading,
    children: render,
}: {
    /** heads the first group of a section, in the text column */
    heading?: ReactNode;
    group: ReturnType<typeof groupBlocks>[number];
    children: (placed: PlacedBlock) => ReactNode;
}) {
    const beside = (text.length > 0 || !!heading) && shotWidth > 0;

    const column = cn(
        'min-w-0 max-w-[70ch] space-y-3.5',
        beside && '@4xl:col-start-1'
    );

    return (
        <div
            className={cn(
                'space-y-4',
                beside &&
                    '@4xl:grid @4xl:grid-cols-[minmax(0,1fr)_minmax(0,min(60%,var(--shot)))] @4xl:grid-rows-[auto_1fr] @4xl:items-start @4xl:gap-x-14 @4xl:gap-y-3.5 @4xl:space-y-0'
            )}
            style={
                {
                    '--shot': `calc(${shotWidth}px + var(--help-frame-extra))`,
                } as CSSProperties
            }
        >
            {(text.length > 0 || heading) && (
                <div className={column}>
                    {heading}
                    {text.map(render)}
                </div>
            )}
            {shots.length > 0 && (
                <div
                    className={cn(
                        'space-y-4',
                        beside &&
                            '@4xl:col-start-2 @4xl:row-span-2 @4xl:row-start-1'
                    )}
                >
                    {shots.map(render)}
                </div>
            )}
            {after.length > 0 && (
                <div className={column}>{after.map(render)}</div>
            )}
        </div>
    );
}

export function HelpArticleView({
    article,
    t,
    inWindow = false,
}: {
    article: HelpArticleDef;
    t: Translator;
    inWindow?: boolean;
}) {
    const render = (base: string, { block, index }: PlacedBlock) => (
        <Block
            key={index}
            block={block}
            base={`${base}.b${index}`}
            t={t}
            inWindow={inWindow}
        />
    );

    // the window shows the article title as its h2
    const Heading = inWindow ? 'h3' : 'h2';

    return (
        <div className={cn('help-article @container', inWindow && 'help-compact')}>
            <div
                className={cn(
                    'text-base leading-relaxed text-hud-ink',
                    !inWindow && '@4xl:text-lg'
                )}
            >
                {article.sections.map((section, i) => {
                    const base = `${article.slug}.sections.s${i}`;

                    const heading = (
                        <Heading
                            className={cn(
                                'help-heading hud-sc leading-tight',
                                inWindow ? 'text-xl' : 'text-xl sm:text-2xl'
                            )}
                        >
                            <HelpMedallion name={section.icon} />
                            <span className="help-heading-title">
                                {t(`${base}.heading`)}
                            </span>
                        </Heading>
                    );

                    return (
                        <Fragment key={i}>
                            {i > 0 && (
                                <div
                                    aria-hidden
                                    className={cn(
                                        'help-rule',
                                        inWindow ? 'my-5' : 'my-6'
                                    )}
                                >
                                    <span />
                                </div>
                            )}
                            <section className="space-y-4">
                                {groupBlocks(section.blocks).map((group, g) => (
                                    <Group
                                        key={g}
                                        group={group}
                                        heading={g === 0 ? heading : undefined}
                                    >
                                        {(placed) => render(base, placed)}
                                    </Group>
                                ))}
                            </section>
                        </Fragment>
                    );
                })}
            </div>
        </div>
    );
}
