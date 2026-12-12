/**
 * Type declarations for the org packages that are consumed through GitHub and
 * do not ship their own declarations yet. They mirror the actual runtime shape.
 */

declare module '@sailfish/nanolog' {
    export interface Logger {
        (childNamespace: string): Logger;
        debug (...args: unknown[]): void;
        log (...args: unknown[]): void;
        info (...args: unknown[]): void;
        warn (...args: unknown[]): void;
        warning (...args: unknown[]): void;
        error (...args: unknown[]): void;
    }

    export interface CreateLog {
        (namespace?: string): Logger;
        /** @deprecated does nothing */
        enable: () => void;
        /** @deprecated does nothing */
        disable: () => void;
    }

    const nanolog: CreateLog;
    export default nanolog;
}

declare module '@sailfish/startaudiocontext' {
    import type {AudioContextLike} from './types.ts';

    const startAudioContext: (context: AudioContextLike) => void;
    export default startAudioContext;
}
