import { MarkdownLite } from '@/components/common/entity/MarkdownLite';
import type { Slide } from '@/types/show';

export function TextSlideView({ slide }: { slide: Slide }) {
    return (
        <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-hud-panel-2 px-8 py-12">
            <div className="max-w-4xl text-center">
                {slide.title && (
                    <h2 className="hud-sc mb-6 text-3xl tracking-[.08em] text-hud-ink md:text-5xl">
                        {slide.title}
                    </h2>
                )}
                <MarkdownLite
                    text={slide.text ?? ''}
                    className="space-y-4 text-xl text-hud-bone md:text-3xl [&_table]:text-left [&_table]:text-lg md:[&_table]:text-2xl"
                />
            </div>
        </div>
    );
}
