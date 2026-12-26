import type { ReactNode, Ref } from 'react';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';

interface BoardPanelProps {
    title: string;
    /** a picture fills the top of the panel, an icon stands in for a missing one */
    image?: string;
    icon?: ReactNode;
    counter?: ReactNode;
    error?: string;
    ref?: Ref<HTMLElement>;
    children: ReactNode;
}

export function BoardPanel({
    title,
    image,
    icon,
    counter,
    error,
    ref,
    children,
}: BoardPanelProps) {
    return (
        <aside ref={ref} className="quiz-panel">
            {(image || icon) && (
                <div className="quiz-panel-art" data-icon={!image || undefined}>
                    {image ? (
                        <OptimizedImage
                            src={image}
                            alt=""
                            width={512}
                            height={512}
                        />
                    ) : (
                        icon
                    )}
                </div>
            )}
            <div className="quiz-panel-head">
                <h4 className="hud-sc" aria-live="polite">
                    {title}
                </h4>
                {counter}
            </div>
            <div className="quiz-panel-body">
                {error && (
                    <p role="alert" className="text-hud-danger">
                        {error}
                    </p>
                )}
                {children}
            </div>
        </aside>
    );
}

export function BoardCounter({
    picked,
    target,
}: {
    picked: number;
    target: number;
}) {
    return (
        <span className="quiz-count" data-done={picked >= target}>
            {`${Math.min(picked, target)} / ${target}`}
        </span>
    );
}
