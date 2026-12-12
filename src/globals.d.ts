export {};

declare global {
    interface Window {
        /** Safari (and older WebKit) exposes the audio context under this name. */
        webkitAudioContext?: typeof AudioContext;
    }
}
