import type {EffectEngineLike, AudioNodeLike, AudioNodeTarget, AudioPlayerLike} from '../types.ts';

/** A target an effect can be patched into. Some targets point further upstream. */
export type EffectTarget = AudioNodeTarget & {target?: EffectTarget | null};

/**
 * An effect on an AudioPlayer and all its SoundPlayers.
 */
class Effect {
    audioEngine: EffectEngineLike;
    audioPlayer: AudioPlayerLike | null;
    lastEffect: Effect | null;
    value: number;
    initialized: boolean;
    inputNode: AudioNodeLike | null;
    outputNode: AudioNodeLike | null;
    target: EffectTarget | null;
    // NaN until the effect is first patched into the graph, matching the
    // original JavaScript where reading the unset property produced NaN and
    // every comparison against it was false.
    _lastPatch: number = Number.NaN;

    /**
     * @param audioEngine - audio engine this runs with
     * @param audioPlayer - audio player this affects
     * @param lastEffect - effect in the chain before this one
     */
    constructor (audioEngine: EffectEngineLike, audioPlayer: AudioPlayerLike | null, lastEffect: Effect | null) {
        this.audioEngine = audioEngine;
        this.audioPlayer = audioPlayer;
        this.lastEffect = lastEffect;

        this.value = this.DEFAULT_VALUE;

        this.initialized = false;

        this.inputNode = null;
        this.outputNode = null;

        this.target = null;
    }

    /** Return the name of the effect. */
    get name (): string {
        throw new Error(`${this.constructor.name}.name is not implemented`);
    }

    /**
     * Default value to set the Effect to when constructed and when clear'ed.
     */
    get DEFAULT_VALUE (): number {
        return 0;
    }

    /**
     * Should the effect be connected to the audio graph?
     * The pitch effect is an example that does not need to be patched in.
     * Instead of affecting the graph it affects the player directly.
     * @return is the effect affecting the graph?
     */
    get _isPatch (): boolean {
        return this.initialized && (this.value !== this.DEFAULT_VALUE || this.audioPlayer === null);
    }

    /** @returns audio node that is the input for this effect */
    getInputNode (): AudioNodeLike {
        if (this._isPatch) {
            return this.inputNode!;
        }
        return this.target!.getInputNode();
    }

    /**
     * Initialize the Effect.
     * Effects start out uninitialized. Then initialize when they are first set
     * with some value.
     * @throws throws when left unimplemented
     */
    initialize (): void {
        throw new Error(`${this.constructor.name}.initialize is not implemented.`);
    }

    /**
     * Set the effects value.
     * @private
     * @param value - new value to set effect to
     */
    _set (value: number): void {
        throw new Error(`${this.constructor.name}._set is not implemented.`);
    }

    /**
     * Set the effects value.
     * @param value - new value to set effect to
     */
    set (value: number): void {
        // Initialize the node on first set.
        if (!this.initialized) {
            this.initialize();
        }

        // Store whether the graph should currently affected by this effect.
        const wasPatch = this._isPatch;
        if (wasPatch) {
            this._lastPatch = this.audioEngine.currentTime;
        }

        // Call the internal implementation per this Effect.
        if (value !== this.value) {
            this._set(value);
        }

        // Connect or disconnect from the graph if this now applies or no longer
        // applies an effect.
        if (this._isPatch !== wasPatch && this.target !== null) {
            this.connect(this.target);
        }
    }

    /** Update the effect for changes in the audioPlayer. */
    update (): void {}

    /** Clear the value back to the default. */
    clear (): void {
        this.set(this.DEFAULT_VALUE);
    }

    /**
     * Connect this effect's output to another audio node.
     * @param target - target whose node should be connected
     */
    connect (target: EffectTarget | null): void {
        if (target === null) {
            throw new Error('target may not be null');
        }

        const checkForCircularReference = (subtarget: EffectTarget | null | undefined): boolean => {
            if (subtarget) {
                if (subtarget === this) {
                    return true;
                }
                return checkForCircularReference(subtarget.target);
            }
            return false;
        };
        if (checkForCircularReference(target)) {
            throw new Error('Effect cannot connect to itself');
        }

        this.target = target;

        if (this.outputNode !== null) {
            this.outputNode.disconnect();
        }

        if (this._isPatch || this._lastPatch + this.audioEngine.DECAY_DURATION < this.audioEngine.currentTime) {
            this.outputNode!.connect(target.getInputNode());
        }

        if (this.lastEffect === null) {
            if (this.audioPlayer !== null) {
                this.audioPlayer.connect(this);
            }
        } else {
            this.lastEffect.connect(this);
        }
    }

    /** Clean up and disconnect audio nodes. */
    dispose (): void {
        this.inputNode = null;
        this.outputNode = null;
        this.target = null;

        this.initialized = false;
    }
}

export default Effect;
