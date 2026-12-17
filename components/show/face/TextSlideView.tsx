import './show-stage.css';
import { MarkdownLite } from '@/components/common/entity/MarkdownLite';
import type { Slide } from '@/types/show';

export function TextSlideView({ slide }: { slide: Slide }) {
    return (
        <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-[var(--palette-art-shadow)] px-8 py-12">
            <div className="w-full text-center">
                {slide.title && (
                    <h2 className="show-text-title hud-sc mb-6 tracking-[.08em] text-[var(--stage-ink)]">
                        {slide.title}
                    </h2>
                )}
                <MarkdownLite
                    text={slide.text ?? ''}
                    className="show-text-body space-y-4 text-[var(--stage-ink-muted)] [&_table]:mx-auto [&_table]:max-w-[60ch] [&_table]:text-[0.8em] [&_td]:px-4 [&_td]:py-1 [&_th]:px-4 [&_th]:hud-label"
                />
            </div>
        </div>
    );
}
