import {describe, expect, it} from 'vitest';

import AudioEngine from '../src/AudioEngine.ts';
import type SoundPlayer from '../src/SoundPlayer.ts';
import {
    FakeAudioBufferSourceNode,
    FakeAudioContext,
    FakeGainNode
} from './helpers/fake-audio-context.ts';

interface Fixture {
    audioContext: FakeAudioContext;
    engine: AudioEngine;
    player: SoundPlayer;
}

const makeFixture = async (): Promise<Fixture> => {
    const audioContext = new FakeAudioContext();
    const engine = new AudioEngine(audioContext);
    const player = await engine.decodeSoundPlayer({data: new Uint8Array(0)});
    if (!player) throw new Error('sound player was not created');
    return {audioContext, engine, player};
};

const outputNodeOf = (player: SoundPlayer): FakeAudioBufferSourceNode =>
    player.outputNode as FakeAudioBufferSourceNode;

describe('SoundPlayer', () => {
    it('play initializes and creates a source node', async () => {
        const {audioContext, player} = await makeFixture();
        expect(player.initialized).toBe(false);

        player.play();

        expect(player.initialized).toBe(true);
        expect(player.isPlaying).toBe(true);
        const outputNode = outputNodeOf(player);
        expect(outputNode.name).toBe('AudioBufferSourceNode');
        expect(outputNode.buffer).toBe(player.buffer);
        expect(outputNode.playbackRate.value).toBe(1);
        expect(outputNode.state).toBe('PLAYING');
        expect(outputNode.connectedTo).toBeNull();
        // source started but is not connected anywhere yet
        expect(audioContext.gainNodes[0]!.inputs).toEqual([]);
    });

    it('connect connects the output node to the engine input', async () => {
        const {audioContext, engine, player} = await makeFixture();

        player.play();
        player.connect(engine);

        const outputNode = outputNodeOf(player);
        const inputNode = audioContext.gainNodes[0]!;
        expect(inputNode.inputs).toEqual([outputNode]);
        expect(outputNode.connectedTo).toBe(inputNode);
    });

    it('stop fades out through a volume gain node', async () => {
        const {audioContext, engine, player} = await makeFixture();
        player.play();
        player.connect(engine);
        const outputNode = outputNodeOf(player);

        audioContext.processTo(0);
        player.stop();

        expect(player.outputNode).toBeNull();
        const inputNode = audioContext.gainNodes[0]!;
        expect(inputNode.inputs).toHaveLength(1);
        const fadeGain = inputNode.inputs[0] as FakeGainNode;
        expect(fadeGain.name).toBe('GainNode');
        expect(fadeGain.inputs).toEqual([outputNode]);
        expect(fadeGain.gain.value).toBe(1);

        audioContext.processTo(engine.DECAY_DURATION / 2);
        expect(outputNode.state).toBe('PLAYING');

        audioContext.processTo(engine.DECAY_DURATION + 0.001);
        expect(fadeGain.gain.value).toBe(0);
        expect(outputNode.state).toBe('FINISHED');
    });

    it('play while starting debounces and finishes previous plays', async () => {
        const {player} = await makeFixture();
        const order: string[] = [];

        player.play();
        const outputNode = player.outputNode;
        expect(player.isStarting).toBe(true);

        void player.finished().then(() => order.push('finished first'));
        player.play();
        void player.finished().then(() => order.push('finished second'));
        player.play();
        void player.finished().then(() => order.push('finished third'));
        player.play();

        expect(player.outputNode).toBe(outputNode);
        expect(outputNodeOf(player).state).toBe('PLAYING');
        await Promise.resolve();

        expect(order).toEqual(['finished first', 'finished second', 'finished third']);
        expect(player.isStarting).toBe(true);
    });

    it('play after the debounce window creates a new source node', async () => {
        const {audioContext, engine, player} = await makeFixture();
        player.play();
        player.connect(engine);
        const firstNode = outputNodeOf(player);

        audioContext.processTo(engine.DECAY_DURATION);
        expect(player.isStarting).toBe(false);

        player.play();
        const secondNode = outputNodeOf(player);
        expect(secondNode).not.toBe(firstNode);
        const inputNode = audioContext.gainNodes[0]!;
        expect(inputNode.inputs).toHaveLength(2);
        expect(firstNode.state).toBe('PLAYING');

        audioContext.processTo(engine.DECAY_DURATION + engine.DECAY_DURATION + 0.001);
        expect(firstNode.state).toBe('FINISHED');
        // let the fade-out player finish disposal
        await Promise.resolve();
        expect(inputNode.inputs).toHaveLength(1);
        expect(inputNode.inputs[0]).toBe(secondNode);
    });

    it('stopImmediately stops playback without fading out', async () => {
        const {player} = await makeFixture();
        player.play();
        const outputNode = outputNodeOf(player);

        player.stopImmediately();

        expect(player.isPlaying).toBe(false);
        expect(player.startingUntil).toBe(0);
        expect(outputNode.state).toBe('FINISHED');
    });

    it('takes a playing player and leaves the original idle', async () => {
        const {player} = await makeFixture();
        player.play();
        const outputNode = outputNodeOf(player);

        const taken = player.take();

        expect(taken).not.toBe(player);
        expect(taken.outputNode).toBe(outputNode);
        expect(taken.isPlaying).toBe(true);
        expect(player.outputNode).toBeNull();
        expect(player.isPlaying).toBe(false);
        expect(player.initialized).toBe(false);
    });

    it('setPlaybackRate updates the source node', async () => {
        const {player} = await makeFixture();
        player.play();

        player.setPlaybackRate(2);

        expect(outputNodeOf(player).playbackRate.value).toBe(2);
    });
});
