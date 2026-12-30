'use client';

import { useTranslations } from 'next-intl';
import { Plus, VenetianMask } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    LORE_CHAPTERS_MAX,
    LORE_TEMPLATES,
} from '@/lib/constants/campaign/lore';
import { cn } from '@/lib/utils';
import { loreVisibility } from '@/lib/utils/campaign/lore-visibility';
import type { LoreChapter, LoreTemplate } from '@/types/campaign/lore';

export function LoreChapterList({
    chapters,
    selectedId,
    titleOf,
    locked,
    onSelect,
    onAdd,
}: {
    chapters: LoreChapter[];
    selectedId: string | undefined;
    titleOf: (chapter: LoreChapter) => string;
    locked: boolean;
    onSelect: (id: string) => void;
    onAdd: (template?: LoreTemplate) => void;
}) {
    const t = useTranslations('ruleBook.lore');

    const missing = LORE_TEMPLATES.filter(
        (template) => !chapters.some((c) => c.id === template)
    );

    return (
        <div className="space-y-2">
            <nav aria-label={t('editor.chapters')}>
                <ul className="flex flex-col gap-0.5">
                    {chapters.map((chapter) => {
                        const seen = loreVisibility(chapter.doc);

                        return (
                            <li key={chapter.id}>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="chip"
                                    aria-current={
                                        chapter.id === selectedId
                                            ? 'true'
                                            : undefined
                                    }
                                    disabled={
                                        locked && chapter.id !== selectedId
                                    }
                                    onClick={() => onSelect(chapter.id)}
                                    className={cn(
                                        'w-full justify-start border border-transparent px-4 py-2 text-base text-hud-muted has-[>svg]:px-4',
                                        chapter.id === selectedId &&
                                            'border-hud-accent/45 bg-hud-accent/10 text-hud-ink'
                                    )}
                                >
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate">
                                            {titleOf(chapter)}
                                        </span>
                                        {(seen === 'empty' ||
                                            seen === 'secretOnly') && (
                                            <span className="block text-xs font-normal whitespace-normal text-hud-faint">
                                                {t(`editor.hidden.${seen}`)}
                                            </span>
                                        )}
                                    </span>
                                    {seen === 'mixed' && (
                                        <VenetianMask
                                            role="img"
                                            aria-hidden={false}
                                            aria-label={t('editor.hasSecret')}
                                            className="size-4 shrink-0"
                                        />
                                    )}
                                </Button>
                            </li>
                        );
                    })}
                </ul>
            </nav>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full"
                        disabled={locked || chapters.length >= LORE_CHAPTERS_MAX}
                    >
                        <Plus aria-hidden />
                        {t('editor.add')}
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                    <DropdownMenuItem onSelect={() => onAdd()}>
                        {t('editor.own')}
                    </DropdownMenuItem>
                    {missing.map((template) => (
                        <DropdownMenuItem
                            key={template}
                            onSelect={() => onAdd(template)}
                        >
                            {t(`templates.${template}`)}
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}
