import log from './log.ts';
import type EffectChain from './effects/EffectChain.ts';
import type SoundPlayer from './SoundPlayer.ts';
import type {TargetLike} from './types.ts';
import type AudioEngine from './AudioEngine.ts';

/**
 * A symbol indicating all targets are to be affected.
 */
const ALL_TARGETS = '*';

class SoundBank {
    /** AudioEngine this SoundBank is related to. */
    audioEngine: AudioEngine;

    /** Map of ids to soundPlayers. */
    soundPlayers: Record<string, SoundPlayer>;

    /** Map of targets by sound id. */
    playerTargets: Map<string, TargetLike>;

    /** Map of effect chains by sound id. */
    soundEffects: Map<string, EffectChain>;

    /** Original EffectChain cloned for every playing sound. */
    effectChainPrime: EffectChain;

    /**
     * @param audioEngine - related AudioEngine
     * @param effectChainPrime - original EffectChain cloned for playing sounds
     */
    constructor (audioEngine: AudioEngine, effectChainPrime: EffectChain) {
        this.audioEngine = audioEngine;
        this.soundPlayers = {};
        this.playerTargets = new Map();
        this.soundEffects = new Map();
        this.effectChainPrime = effectChainPrime;
    }

    /**
     * Add a sound player instance likely from AudioEngine.decodeSoundPlayer.
     * @param soundPlayer - SoundPlayer to add
     */
    addSoundPlayer (soundPlayer: SoundPlayer): void {
        this.soundPlayers[soundPlayer.id] = soundPlayer;
    }

    /**
     * Get a sound player by id.
     * @param soundId - sound to look for
     * @returns instance of sound player for the id
     */
    getSoundPlayer (soundId: string): SoundPlayer {
        const player = this.soundPlayers[soundId];
        if (!player) {
            log.error(`SoundBank.getSoundPlayer(${soundId}): called missing sound in bank`);
        }

        return player!;
    }

    /**
     * Get a sound EffectChain by id.
     * @param sound - sound to look for an EffectChain
     * @returns available EffectChain for this id
     */
    getSoundEffects (sound: string): EffectChain {
        if (!this.soundEffects.has(sound)) {
            this.soundEffects.set(sound, this.effectChainPrime.clone());
        }

        return this.soundEffects.get(sound)!;
    }

    /**
     * Remove a single sound player and release its resources.
     * @param soundId - the id of the sound player to remove
     */
    removeSoundPlayer (soundId: string): void {
        const player = this.soundPlayers[soundId];
        if (player) {
            player.dispose();
            delete this.soundPlayers[soundId];
        }

        const effects = this.soundEffects.get(soundId);
        if (effects) {
            if (player) {
                effects.removeSoundPlayer(player);
            }
            effects.dispose();
            this.soundEffects.delete(soundId);
        }

        this.playerTargets.delete(soundId);
    }

    /**
     * Play a sound.
     * @param target - Target to play for
     * @param soundId - id of sound to play
     * @returns promise that resolves when the sound finishes playback
     */
    playSound (target: TargetLike, soundId: string): Promise<void> {
        const effects = this.getSoundEffects(soundId);
        const player = this.getSoundPlayer(soundId);

        if (this.playerTargets.get(soundId) !== target) {
            // make sure to stop the old sound, effectively "forking" the output
            // when the target switches before we adjust its effects
            player.stop();
        }

        this.playerTargets.set(soundId, target);
        effects.addSoundPlayer(player);
        effects.setEffectsFromTarget(target);
        player.connect(effects);

        player.play();

        return player.finished();
    }

    /**
     * Set the effects (pan, pitch, and volume) from values on the given target.
     * @param target - target to set values from
     */
    setEffects (target: TargetLike): void {
        this.playerTargets.forEach((playerTarget, key) => {
            if (playerTarget === target) {
                this.getSoundEffects(key).setEffectsFromTarget(target);
            }
        });
    }

    /**
     * Stop playback of sound by id if it was last played by the target.
     * @param target - target to check if it last played the sound
     * @param soundId - id of the sound to stop
     */
    stop (target: TargetLike, soundId: string): void {
        if (this.playerTargets.get(soundId) === target) {
            this.getSoundPlayer(soundId).stop();
        }
    }

    /**
     * Stop all sounds for all targets or a specific target.
     * @param target - a symbol for all targets or the target to stop sounds for
     */
    stopAllSounds (target: TargetLike | string = ALL_TARGETS): void {
        this.playerTargets.forEach((playerTarget, key) => {
            if (target === ALL_TARGETS || playerTarget === target) {
                this.getSoundPlayer(key).stop();
            }
        });
    }

    /** Dispose of all EffectChains and SoundPlayers. */
    dispose (): void {
        this.playerTargets.clear();
        this.soundEffects.forEach(effects => effects.dispose());
        this.soundEffects.clear();
        for (const soundId in this.soundPlayers) {
            if (Object.prototype.hasOwnProperty.call(this.soundPlayers, soundId)) {
                this.soundPlayers[soundId]!.dispose();
            }
        }
        this.soundPlayers = {};
    }
}

export default SoundBank;
