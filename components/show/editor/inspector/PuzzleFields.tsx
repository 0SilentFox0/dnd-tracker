'use client';

import { useTranslations } from 'next-intl';

import { PuzzlePreview } from '../PuzzlePreview';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import {
    PUZZLE_MAX_PIECES,
    PUZZLE_MIN_PIECES,
} from '@/lib/constants/media/show';
import { randomPuzzleSeed } from '@/lib/utils/puzzle/generate';
import type { PuzzleCut, PuzzleSpec } from '@/types/media/show';

const CUTS: PuzzleCut[] = ['classic', 'organic', 'straight'];

export function PuzzleFields({
    puzzle,
    imageUrl,
    preview,
    onChange,
}: {
    puzzle: PuzzleSpec;
    imageUrl: string;
    preview: boolean;
    onChange(puzzle: PuzzleSpec): void;
}) {
    const t = useTranslations('show');

    return (
        <>
            {preview && <PuzzlePreview spec={puzzle} imageUrl={imageUrl} />}
            <div className="flex flex-wrap items-center gap-2">
                {CUTS.map((cut) => (
                    <Button
                        key={cut}
                        type="button"
                        size="sm"
                        variant={puzzle.cut === cut ? 'default' : 'outline'}
                        aria-pressed={puzzle.cut === cut}
                        onClick={() => onChange({ ...puzzle, cut })}
                    >
                        {t(`slideDialog.cuts.${cut}`)}
                    </Button>
                ))}
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                        onChange({ ...puzzle, seed: randomPuzzleSeed() })
                    }
                >
                    {t('slideDialog.shuffle')}
                </Button>
            </div>
            <Label
                variant="plain"
                className="flex items-center gap-3 text-sm text-hud-bone"
            >
                {t('slideDialog.pieces', { count: puzzle.count })}
                <Slider
                    aria-label={t('slideDialog.piecesLabel')}
                    min={PUZZLE_MIN_PIECES}
                    max={PUZZLE_MAX_PIECES}
                    value={puzzle.count}
                    onValueChange={(count) => onChange({ ...puzzle, count })}
                    className="flex-1"
                />
            </Label>
        </>
    );
}
