'use client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Disclosure } from '@/components/ui/disclosure';
import { Label } from '@/components/ui/label';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { ChapterBlock } from '@/lib/utils/compendium-import/categories';
import { NOTES_LIMIT_BYTES } from '@/lib/utils/compendium-import/categories';

const kb = (bytes: number) => Math.round(bytes / 1024);

export function CompendiumMaterials({
    blocks,
    excluded,
    busy,
    onChange,
}: {
    blocks: ChapterBlock[];
    excluded: string[];
    busy: boolean;
    onChange: (excluded: string[]) => void;
}) {
    const t = useTranslator('compendium');

    if (!blocks.length) return null;

    const toggle = (paths: string[], on: boolean) =>
        onChange(
            on
                ? excluded.filter((path) => !paths.includes(path))
                : [...new Set([...excluded, ...paths])]
        );

    return (
        <div className="space-y-2">
            {blocks.map((block) => {
                const paths = block.chapters.map((chapter) => chapter.path);

                const chosen = paths.filter(
                    (path) => !excluded.includes(path)
                ).length;

                return (
                    <Disclosure
                        key={`${block.kind}:${block.index}`}
                        className="rounded-lg border border-hud-rule p-2 text-sm"
                        summary={
                            <span className="text-hud-ink">
                                {t('materials.summary', {
                                    title: block.title,
                                    chosen,
                                    total: paths.length,
                                })}
                            </span>
                        }
                    >
                        <div className="mt-2 flex flex-wrap gap-2">
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => toggle(paths, true)}
                            >
                                {t('materials.all')}
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => toggle(paths, false)}
                            >
                                {t('materials.none')}
                            </Button>
                        </div>
                        {block.chapters.map((chapter) => (
                            <Label
                                variant="plain"
                                className="mt-1 flex items-start gap-2"
                                key={chapter.path}
                            >
                                <Checkbox
                                    className="mt-0.5 h-4 w-4 shrink-0 accent-hud-accent"
                                    checked={!excluded.includes(chapter.path)}
                                    disabled={busy}
                                    onCheckedChange={(v) =>
                                        toggle([chapter.path], v === true)
                                    }
                                />
                                <span className="min-w-0 break-words">
                                    {chapter.name ??
                                        t('categoriesStep.chapterDefault', {
                                            n: chapter.n,
                                        })}
                                    {chapter.oversized && (
                                        <span className="text-hud-bad">
                                            {' '}
                                            —{' '}
                                            {t('materials.oversized', {
                                                kb: kb(chapter.bytes),
                                                limit: kb(NOTES_LIMIT_BYTES),
                                            })}
                                        </span>
                                    )}
                                </span>
                            </Label>
                        ))}
                    </Disclosure>
                );
            })}
        </div>
    );
}
