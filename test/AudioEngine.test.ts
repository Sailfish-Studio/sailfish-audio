import {describe, expect, it} from 'vitest';

import AudioEngine from '../src/AudioEngine.ts';
import {FakeAudioContext} from './helpers/fake-audio-context.ts';

const makeEngine = (): {audioContext: FakeAudioContext; engine: AudioEngine} => {
    const audioContext = new FakeAudioContext();
    return {audioContext, engine: new AudioEngine(audioContext)};
};

describe('AudioEngine', () => {
    it('connects its input node to the destination', () => {
        const {audioContext, engine} = makeEngine();

        expect(audioContext.gainNodes).toHaveLength(1);
        const inputNode = audioContext.gainNodes[0]!;
        expect(inputNode).toBe(engine.inputNode);
        expect(audioContext.destination.inputs).toEqual([inputNode]);
    });

    it('exposes the current time and decay constants', () => {
        const {engine} = makeEngine();

        expect(engine.currentTime).toBe(0);
        expect(engine.DECAY_DURATION).toBe(0.025);
        expect(engine.DECAY_WAIT).toBe(0.05);
        expect(engine.EFFECT_NAMES).toEqual({pitch: 'pitch', pan: 'pan'});
    });

    it('decodes a sound into a sound player', async () => {
        const {engine} = makeEngine();

        const player = await engine.decodeSoundPlayer({data: new Uint8Array(0)});

        expect(player).toBeDefined();
        expect(player!.id).toHaveLength(20);
        expect(player!.buffer.length).toBe(8820);
        expect(player!.initialized).toBe(false);
    });

    it('creates a sound bank with an effect chain', () => {
        const {engine} = makeEngine();

        const bank = engine.createBank();

        expect(bank.effectChainPrime).toBeDefined();
        expect(bank.effectChainPrime.effects.length).toBe(3);
    });

    it('falls back to an empty sound when decoding fails', async () => {
        const {audioContext, engine} = makeEngine();
        audioContext.failDecoding = true;

        const player = await engine.decodeSoundPlayer({data: new Uint8Array(0)});

        expect(player).toBeDefined();
        expect(player!.buffer.length).toBe(1);
    });
});
