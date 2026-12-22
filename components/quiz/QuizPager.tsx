import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface QuizPagerProps {
    page: number;
    pages: number;
    onPage(page: number): void;
    labels: { prev: string; next: string; progress: string };
}

export function QuizPager({ page, pages, onPage, labels }: QuizPagerProps) {
    if (pages < 2) return null;

    return (
        <div className="quiz-pager">
            <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={labels.prev}
                disabled={page === 0}
                onClick={() => onPage(page - 1)}
            >
                <ChevronLeft className="size-4" aria-hidden />
            </Button>
            <span className="text-sm text-hud-muted" aria-live="polite">
                {labels.progress}
            </span>
            <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={labels.next}
                disabled={page >= pages - 1}
                onClick={() => onPage(page + 1)}
            >
                <ChevronRight className="size-4" aria-hidden />
            </Button>
        </div>
    );
}
