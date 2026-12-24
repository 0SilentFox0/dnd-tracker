import { type ComponentProps, useState } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';

import type { RecipeGallery as Gallery } from './RecipeGallery';

import { LoadingState } from '@/components/common/states';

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

const RecipeGallery = dynamic(
    () => import('./RecipeGallery').then((m) => m.RecipeGallery),
    { ssr: false, loading: () => <GalleryLoading /> }
);

/** Loads on the first opening and stays mounted, so that closing keeps its animation. */
export function LazyRecipeGallery(props: ComponentProps<typeof Gallery>) {
    const [wanted, setWanted] = useState(props.open);

    if (props.open && !wanted) setWanted(true);

    return wanted ? <RecipeGallery {...props} /> : null;
}
