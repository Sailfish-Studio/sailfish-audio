/**
 * Structural subsets of the Web Audio API used by this package.
 *
 * Real browser `AudioContext` instances satisfy these interfaces (they have
 * all of these members), which keeps the engine testable with lightweight
 * stand-ins and lets the same code run against any spec-compliant context.
 */

import type Effect from './effects/Effect.ts';

export interface AudioParamLike {
    value: number;
    setValueAtTime (value: number, startTime: number): void;
    linearRampToValueAtTime (value: number, startTime: number): void;
    setTargetAtTime (value: number, startTime: number, timeConstant: number): void;
}

export interface AudioNodeLike {
    connect (destination: AudioNodeLike, output?: number, input?: number): unknown;
    disconnect (): void;
}

export interface GainNodeLike extends AudioNodeLike {
    gain: AudioParamLike;
}

export interface AudioBufferLike {
    readonly length: number;
    readonly numberOfChannels: number;
    readonly sampleRate: number;
    getChannelData (channel: number): Float32Array;
}

export type EndedListener = (event: Event) => void;

export interface AudioBufferSourceNodeLike extends AudioNodeLike {
    buffer: AudioBufferLike | null;
    playbackRate: AudioParamLike;
    start (when?: number): void;
    stop (when?: number): void;
    addEventListener (type: 'ended', listener: EndedListener): void;
    removeEventListener (type: 'ended', listener: EndedListener): void;
}

export interface ChannelMergerNodeLike extends AudioNodeLike {}

export interface AnalyserNodeLike extends AudioNodeLike {
    fftSize: number;
    getFloatTimeDomainData (array: Float32Array): void;
}

export interface MediaStreamLike {
    active: boolean;
}

export interface MediaStreamAudioSourceNodeLike extends AudioNodeLike {}

export interface AudioContextLike {
    readonly currentTime: number;
    /** Present on real contexts; optional so tests can omit it. */
    readonly state?: AudioContextState;
    /** Present on real contexts; optional so tests can omit it. */
    resume?(): Promise<void>;
    readonly sampleRate: number;
    readonly destination: AudioNodeLike;
    createGain (): GainNodeLike;
    createBufferSource (): AudioBufferSourceNodeLike;
    createBuffer (numberOfChannels: number, length: number, sampleRate: number): AudioBufferLike;
    createChannelMerger (numberOfInputs?: number): ChannelMergerNodeLike;
    createAnalyser (): AnalyserNodeLike;
    createMediaStreamSource (stream: MediaStreamLike): MediaStreamAudioSourceNodeLike;
    decodeAudioData (
        audioData: ArrayBuffer,
        successCallback?: (decoded: AudioBufferLike) => void,
        errorCallback?: (error: Error) => void
    ): Promise<AudioBufferLike>;
}

/** The slice of an audio context effects need. */
export interface AudioGraphLike {
    createGain (): GainNodeLike;
    createChannelMerger (numberOfInputs?: number): ChannelMergerNodeLike;
}

/** The global audio state available to effects. */
export interface EffectEngineLike {
    readonly audioContext: AudioGraphLike;
    readonly currentTime: number;
    readonly DECAY_DURATION: number;
    readonly DECAY_WAIT: number;
}

/** Something that can be connected to an audio node. */
export interface AudioNodeTarget {
    getInputNode (): AudioNodeLike;
}

/** A `SoundPlayer` as seen by a `PitchEffect`. */
export interface SoundPlayerLike {
    setPlaybackRate (value: number): void;
}

/** The object an `Effect` belongs to: a chain (or a lone player). */
export interface AudioPlayerLike {
    connect (target: AudioNodeTarget): unknown;
    getInputNode?(): AudioNodeLike;
    getSoundPlayers?(): SoundPlayerLike[];
}

/** A Scratch target (sprite, stage, clone) the engine can read effects from. */
export interface TargetLike {
    soundEffects?: Record<string, number>;
    [property: string]: unknown;
}

/** A sound decoded or waiting to be decoded. */
export interface SoundLike {
    data: Uint8Array;
}

/** A constructor for one of the effects in an `EffectChain`. */
export interface EffectConstructor {
    new (audioEngine: EffectEngineLike, audioPlayer: AudioPlayerLike | null, lastEffect: Effect | null): Effect;
    readonly name: string;
}
