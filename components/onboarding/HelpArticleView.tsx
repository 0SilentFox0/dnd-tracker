import type { CSSProperties, ReactNode } from 'react';

import { HelpKeys } from '@/components/help/HelpKeys';
import { HelpLink } from '@/components/help/HelpLink';
import { HelpShot } from '@/components/help/HelpShot';
import type { Translator } from '@/lib/i18n/translate/translator';
import { shotMetaOf, shownWidth } from '@/lib/onboarding/help/shot-meta';
import type { HelpArticleDef, HelpBlockDef } from '@/lib/onboarding/types';
import { cn } from '@/lib/utils';

function Block({
    block,
    base,
    t,
    zoomable,
}: {
    block: HelpBlockDef;
    base: string;
    t: Translator;
    zoomable: boolean;
}) {
    if (block.kind === 'p') return <p>{t(base)}</p>;

    if (block.kind === 'shot') {
        const meta = shotMetaOf(block.id);

        return meta ? (
            <HelpShot
                shot={{ id: block.id, meta, caption: t(base) }}
                zoomable={zoomable}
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
            <ul className="list-disc space-y-1.5 pl-5">
                {Array.from({ length: block.count }, (_, k) => (
                    <li key={k}>{t(`${base}.i${k}`)}</li>
                ))}
            </ul>
        );
    }

    return (
        <HelpLink
            href={block.href}
            className="inline-block text-hud-accent-fg hover:underline"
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
    children: render,
}: {
    group: ReturnType<typeof groupBlocks>[number];
    children: (placed: PlacedBlock) => ReactNode;
}) {
    const beside = text.length > 0 && shotWidth > 0;

    const column = cn(
        'max-w-[70ch] space-y-3',
        beside && '@4xl:col-start-1'
    );

    return (
        <div
            className={cn(
                'space-y-3',
                beside &&
                    '@4xl:grid @4xl:grid-cols-[minmax(0,1fr)_minmax(0,min(60%,var(--shot)))] @4xl:grid-rows-[auto_1fr] @4xl:items-start @4xl:gap-x-8 @4xl:gap-y-3 @4xl:space-y-0'
            )}
            style={{ '--shot': `${shotWidth}px` } as CSSProperties}
        >
            {text.length > 0 && (
                <div className={column}>{text.map(render)}</div>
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
    zoomableShots = true,
}: {
    article: HelpArticleDef;
    t: Translator;
    zoomableShots?: boolean;
}) {
    const render = (base: string, { block, index }: PlacedBlock) => (
        <Block
            key={index}
            block={block}
            base={`${base}.b${index}`}
            t={t}
            zoomable={zoomableShots}
        />
    );

    return (
        <div className="@container">
            <div className="space-y-8 text-base leading-relaxed text-hud-ink @4xl:text-lg">
                {article.sections.map((section, i) => {
                    const base = `${article.slug}.sections.s${i}`;

                    return (
                        <section key={i} className="space-y-3">
                            <h2 className="hud-sc text-xl text-hud-ink @4xl:text-2xl">
                                {t(`${base}.heading`)}
                            </h2>
                            {groupBlocks(section.blocks).map((group, g) => (
                                <Group key={g} group={group}>
                                    {(placed) => render(base, placed)}
                                </Group>
                            ))}
                        </section>
                    );
                })}
            </div>
        </div>
    );
}
