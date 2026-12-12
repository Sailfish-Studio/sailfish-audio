import StartAudioContext from './StartAudioContext.ts';

import log from './log.ts';
import uid from './uid.ts';

import ADPCMSoundDecoder from './ADPCMSoundDecoder.ts';
import Loudness from './Loudness.ts';
import SoundPlayer from './SoundPlayer.ts';

import EffectChain from './effects/EffectChain.ts';
import PanEffect from './effects/PanEffect.ts';
import PitchEffect from './effects/PitchEffect.ts';
import VolumeEffect from './effects/VolumeEffect.ts';

import SoundBank from './SoundBank.ts';
import type {
    AudioBufferLike,
    AudioContextLike,
    EffectConstructor,
    GainNodeLike,
    SoundLike
} from './types.ts';

/**
 * Wrapper to ensure that audioContext.decodeAudioData is a promise.
 * @param audioContext - the current AudioContext
 * @param buffer - audio data buffer to decode
 * @returns a promise that resolves to the decoded audio
 */
const decodeAudioData = function (audioContext: AudioContextLike, buffer: ArrayBuffer): Promise<AudioBufferLike> {
    // Check for newer promise-based API
    if (audioContext.decodeAudioData.length === 1) {
        return audioContext.decodeAudioData(buffer);
    }
    // Fall back to callback API
    return new Promise((resolve, reject) => {
        audioContext.decodeAudioData(buffer,
            decodedAudio => resolve(decodedAudio),
            error => reject(error)
        );
    });
};

/** @returns a new audio context */
const makeAudioContext = (): AudioContextLike => {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) {
        throw new Error('Browser does not support AudioContext');
    }
    return new AudioContext();
};

/**
 * There is a single instance of the AudioEngine. It handles global audio
 * properties and effects, loads all the audio buffers for sounds belonging to
 * sprites.
 */
class AudioEngine {
    /** AudioContext to play and manipulate sounds with. */
    audioContext: AudioContextLike;

    /** Master GainNode that all sounds play through. */
    inputNode: GainNodeLike;

    /** A map of sound IDs to audio buffers, holding sounds for all sprites. */
    audioBuffers: Record<string, AudioBufferLike>;

    /** A loudness detector. */
    loudness: Loudness | null;

    /**
     * Array of effects applied in order, left to right. Left is closest to
     * input, right is closest to output.
     */
    effects: EffectConstructor[];

    constructor (audioContext: AudioContextLike = makeAudioContext()) {
        this.audioContext = audioContext;

        this.inputNode = this.audioContext.createGain();
        this.inputNode.connect(this.audioContext.destination);

        this.audioBuffers = {};

        this.loudness = null;

        this.effects = [PanEffect, PitchEffect, VolumeEffect];

        StartAudioContext(this.audioContext);
    }

    /** Current time in the AudioEngine. */
    get currentTime (): number {
        return this.audioContext.currentTime;
    }

    /** Names of the audio effects. */
    get EFFECT_NAMES (): Record<string, string> {
        return {
            pitch: 'pitch',
            pan: 'pan'
        };
    }

    /**
     * A short duration to transition audio parameters.
     *
     * Used as a time constant for exponential transitions. A general value
     * must be large enough that it does not cut off lower frequency, or bass,
     * sounds. Human hearing lower limit is ~20Hz making a safe value 25
     * milliseconds or 0.025 seconds, where half of a 20Hz wave will play along
     * with the DECAY. Higher frequencies will play multiple waves during the
     * same amount of time and avoid clipping.
     *
     * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/AudioParam/setTargetAtTime}
     */
    get DECAY_DURATION (): number {
        return 0.025;
    }

    /**
     * Some environments cannot smoothly change parameters immediately, provide
     * a small delay before decaying.
     *
     * @see {@link https://bugzilla.mozilla.org/show_bug.cgi?id=1228207}
     */
    get DECAY_WAIT (): number {
        return 0.05;
    }

    /** @returns audio node that is the input for this effect */
    getInputNode (): ReturnType<AudioContextLike['createGain']> {
        return this.inputNode;
    }

    /**
     * Decode a sound, decompressing it into audio samples.
     * @param sound - an object containing audio data and metadata for a sound
     * @returns a promise which resolves to the sound id and buffer if decoded
     */
    async _decodeSound (sound: SoundLike): Promise<[string, AudioBufferLike] | undefined> {
        // Make a copy of the buffer because decoding detaches the original
        // buffer
        const bufferCopy1 = sound.data.buffer.slice(0) as ArrayBuffer;

        // todo: multiple decodings of the same buffer create duplicate decoded
        // copies in audioBuffers. Create a hash id of the buffer or deprecate
        // audioBuffers to avoid memory issues for large audio buffers.
        const soundId = uid();

        // Attempt to decode the sound using the browser's native audio data
        // decoder. If that fails, attempt to decode as ADPCM.
        try {
            const buffer = await decodeAudioData(this.audioContext, bufferCopy1)
                .catch(() => {
                    // If the file is empty, create an empty sound
                    if (sound.data.length === 0) {
                        return this._emptySound();
                    }

                    // The audio context failed to parse the sound data we gave
                    // it, so try to decode as 'adpcm'.
                    // First we need to create another copy of our original data
                    const bufferCopy2 = sound.data.buffer.slice(0) as ArrayBuffer;
                    // Try decoding as adpcm
                    return new ADPCMSoundDecoder(this.audioContext).decode(bufferCopy2)
                        .catch(() => this._emptySound());
                });
            return [soundId, buffer];
        } catch (error) {
            log.warn('audio data could not be decoded', error);
            return undefined;
        }
    }

    /**
     * An empty sound buffer, for use when we are unable to decode a sound file.
     * @returns an empty audio buffer
     */
    _emptySound (): AudioBufferLike {
        return this.audioContext.createBuffer(1, 1, this.audioContext.sampleRate);
    }

    /**
     * Decode a sound, decompressing it into audio samples. Store a reference
     * to the sound in the audioBuffers dictionary, indexed by soundId.
     * @param sound - an object containing audio data and metadata for a sound
     * @returns a promise which resolves to the sound id
     */
    decodeSound (sound: SoundLike): Promise<string | undefined> {
        return this._decodeSound(sound)
            .then(pair => {
                if (!pair) return undefined;
                const [id, buffer] = pair;
                this.audioBuffers[id] = buffer;
                return id;
            });
    }

    /**
     * Decode a sound, decompressing it into audio samples. Create a
     * SoundPlayer instance that can be used to play the sound and stop and
     * fade out playback.
     * @param sound - an object containing audio data and metadata for a sound
     * @returns a promise which resolves to the sound player if decoded
     */
    decodeSoundPlayer (sound: SoundLike): Promise<SoundPlayer | undefined> {
        return this._decodeSound(sound)
            .then(pair => {
                if (!pair) return undefined;
                const [id, buffer] = pair;
                return new SoundPlayer(this, {id, buffer});
            });
    }

    /**
     * Get the current loudness of sound received by the microphone.
     * Sound is measured in RMS and smoothed.
     * @returns loudness scaled 0 to 100
     */
    getLoudness (): number {
        // The microphone has not been set up, so try to connect to it
        if (!this.loudness) {
            this.loudness = new Loudness(this.audioContext);
        }

        return this.loudness.getLoudness();
    }

    /** @returns chain of effects defined by this AudioEngine */
    createEffectChain (): EffectChain {
        const effects = new EffectChain(this, this.effects);
        effects.connect(this);
        return effects;
    }

    /** @returns a sound bank configured with an effect chain */
    createBank (): SoundBank {
        return new SoundBank(this, this.createEffectChain());
    }
}

export default AudioEngine;
