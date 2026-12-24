declare global {
    interface Window {
        webkitAudioContext?: typeof AudioContext;
    }
}

export const audioContextCtor = (): typeof AudioContext | undefined =>
    typeof window === 'undefined'
        ? undefined
        : (window.AudioContext ?? window.webkitAudioContext);
