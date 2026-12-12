import Effect from './Effect.ts';
import type {
    EffectConstructor,
    EffectEngineLike,
    AudioNodeLike,
    AudioNodeTarget,
    AudioPlayerLike,
    SoundPlayerLike,
    TargetLike
} from '../types.ts';

/**
 * Chain of effects that can be applied to a group of SoundPlayers.
 */
class EffectChain implements AudioPlayerLike, AudioNodeTarget {
    /** AudioEngine whose effects these belong to. */
    audioEngine: EffectEngineLike;

    /**
     * Node incoming connections will attach to. This node then connects to
     * the items in the chain which finally connect to some output.
     */
    inputNode: AudioNodeLike;

    /** List of Effect types to create. */
    effects: EffectConstructor[];

    /** List of instantiated Effects. */
    _effects: Effect[];

    /** First effect of this chain. */
    firstEffect: Effect;

    /** Last effect of this chain. */
    lastEffect: Effect;

    target: AudioNodeTarget | null;

    /** A set of players this chain is managing. */
    _soundPlayers: Set<SoundPlayerLike>;

    // Effects are also exposed as properties named after themselves.
    [effectName: string]: unknown;

    /**
     * @param audioEngine - engine whose effects these belong to
     * @param effects - array of Effect classes to construct
     */
    constructor (audioEngine: EffectEngineLike, effects: EffectConstructor[]) {
        this.audioEngine = audioEngine;
        this.inputNode = this.audioEngine.audioContext.createGain();
        this.effects = effects;

        // Effects are instantiated in reverse so that the first refers to the
        // second, the second refers to the third, etc and the last refers to
        // null.
        let lastEffect: Effect | null = null;
        this._effects = effects
            .reverse()
            .map(EffectClass => {
                const effect = new EffectClass(audioEngine, this, lastEffect);
                this[effect.name] = effect;
                lastEffect = effect;
                return effect;
            })
            .reverse();

        this.firstEffect = this._effects[0]!;
        this.lastEffect = this._effects[this._effects.length - 1]!;
        this._soundPlayers = new Set();
        this.target = null;
    }

    /** Create a clone of the EffectChain. */
    clone (): EffectChain {
        const chain = new EffectChain(this.audioEngine, this.effects);
        if (this.target) {
            chain.connect(this.target);
        }
        return chain;
    }

    /** Add a sound player. */
    addSoundPlayer (soundPlayer: SoundPlayerLike): void {
        if (!this._soundPlayers.has(soundPlayer)) {
            this._soundPlayers.add(soundPlayer);
            this.update();
        }
    }

    /** Remove a sound player. */
    removeSoundPlayer (soundPlayer: SoundPlayerLike): void {
        this._soundPlayers.delete(soundPlayer);
    }

    /** @returns audio node the upstream can connect to */
    getInputNode (): AudioNodeLike {
        return this.inputNode;
    }

    /**
     * Connect this player's output to another audio node.
     * @param target - target whose node should be connected
     */
    connect (target: AudioNodeTarget): void {
        const {firstEffect, lastEffect} = this;

        if (target === lastEffect) {
            this.inputNode.disconnect();
            this.inputNode.connect(lastEffect.getInputNode());

            return;
        } else if (target === firstEffect) {
            return;
        }

        this.target = target;

        firstEffect.connect(target);
    }

    /** @returns sound players managed by this chain */
    getSoundPlayers (): SoundPlayerLike[] {
        return [...this._soundPlayers];
    }

    /**
     * Set Effect values with named values on target.soundEffects if it exists
     * and then from target itself.
     * @param target - target to set values from
     */
    setEffectsFromTarget (target: TargetLike): void {
        this._effects.forEach(effect => {
            const effectValues = target.soundEffects;
            if (effectValues && effect.name in effectValues) {
                const value = effectValues[effect.name];
                if (typeof value === 'number') effect.set(value);
            } else if (effect.name in target) {
                const value = target[effect.name];
                if (typeof value === 'number') effect.set(value);
            }
        });
    }

    /**
     * Set an effect value by its name.
     * @param effect - effect name to change
     * @param value - value to set effect to
     */
    set (effect: string, value: number): void {
        if (effect in this) {
            const target = this[effect];
            if (target instanceof Effect) {
                target.set(value);
            }
        }
    }

    /** Update managed sound players with the effects on this chain. */
    update (): void {
        this._effects.forEach(effect => effect.update());
    }

    /** Clear all effects to their default values. */
    clear (): void {
        this._effects.forEach(effect => effect.clear());
    }

    /** Dispose of all effects in this chain. */
    dispose (): void {
        this._soundPlayers.clear();
        this._effects.forEach(effect => effect.dispose());
    }
}

export default EffectChain;
