import { type ComponentProps, useState } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';

import type { RecipeGallery as Gallery } from './RecipeGallery';

import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { ErrorState, LoadingState } from '@/components/common/states';

function GalleryLoading() {
    return createPortal(
        <div className="fixed inset-0 z-50 flex animate-in items-center justify-center bg-black/70 p-4 delay-150 duration-200 fill-mode-both fade-in-0">
            <div className="w-full max-w-lg rounded-xl bg-hud-panel p-6">
                <LoadingState />
            </div>
        </div>,
        document.body
    );
}

type GalleryProps = ComponentProps<typeof Gallery>;

const lazyGallery = () =>
    dynamic<GalleryProps>(
        () => import('./RecipeGallery').then((m) => m.RecipeGallery),
        { ssr: false, loading: () => <GalleryLoading /> }
    );

// A lazy component remembers its failure for good: the next attempt needs a new one
let latest = lazyGallery();

/** Loads on the first opening and stays mounted, so that closing keeps its animation. */
export function LazyRecipeGallery(props: GalleryProps) {
    const { open, onOpenChange } = props;

    const [RecipeGallery, setRecipeGallery] = useState(() => latest);

    const [phase, setPhase] = useState<'idle' | 'mounted' | 'failed'>('idle');

    if (open && phase !== 'mounted') setPhase('mounted');

    if (phase === 'failed')
        return (
            <ErrorState
                error={undefined}
                onRetry={() => onOpenChange(true)}
                className="mt-2 py-4"
            />
        );

    return phase === 'mounted' ? (
        <ErrorBoundary
            resetKey=""
            onError={() => {
                latest = lazyGallery();
                setRecipeGallery(() => latest);
                setPhase('failed');
                onOpenChange(false);
            }}
        >
            <RecipeGallery {...props} />
        </ErrorBoundary>
    ) : null;
}
