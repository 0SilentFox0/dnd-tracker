import { useFogQuality } from '@/lib/hooks/common/canvas/useFogQuality';
import { useOnScreen } from '@/lib/hooks/common/measure/useOnScreen';

/** Whether a decorative shader loop of this element may run; a hidden tab already stops rAF. */
export function useAmbientMotion(el: Element | null): boolean {
    const quality = useFogQuality({ trackHidden: false });

    const visible = useOnScreen(el);

    return quality === 'live' && visible;
}
