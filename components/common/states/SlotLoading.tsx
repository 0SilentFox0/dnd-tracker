import { LoadingState } from './LoadingState';

/** `loading` of a lazy system slot that fills a tab or a section; without `loading` next/dynamic adds no Suspense boundary and the whole page hides */
export const SlotLoading = () => <LoadingState />;
