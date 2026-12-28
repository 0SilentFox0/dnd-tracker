import { HelpKeys } from '@/components/help/HelpKeys';
import { HelpLink } from '@/components/help/HelpLink';
import { HelpShot } from '@/components/help/HelpShot';
import type { Translator } from '@/lib/i18n/translate/translator';
import { shotMetaOf } from '@/lib/onboarding/help/shot-meta';
import type { HelpArticleDef, HelpBlockDef } from '@/lib/onboarding/types';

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
            <ul className="list-disc space-y-1 pl-5">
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

export function HelpArticleView({
    article,
    t,
    zoomableShots = true,
}: {
    article: HelpArticleDef;
    t: Translator;
    zoomableShots?: boolean;
}) {
    return (
        <div className="space-y-6 text-sm leading-relaxed text-hud-ink">
            {article.sections.map((section, i) => {
                const base = `${article.slug}.sections.s${i}`;

                return (
                    <section key={i} className="space-y-2">
                        <h2 className="hud-sc text-base text-hud-ink">
                            {t(`${base}.heading`)}
                        </h2>
                        {section.blocks.map((block, j) => (
                            <Block
                                key={j}
                                block={block}
                                base={`${base}.b${j}`}
                                t={t}
                                zoomable={zoomableShots}
                            />
                        ))}
                    </section>
                );
            })}
        </div>
    );
}
