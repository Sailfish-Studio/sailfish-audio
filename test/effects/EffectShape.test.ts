import {describe, expect, it} from 'vitest';

import PanEffect from '../../src/effects/PanEffect.ts';
import PitchEffect from '../../src/effects/PitchEffect.ts';
import VolumeEffect from '../../src/effects/VolumeEffect.ts';
import type {EffectConstructor} from '../../src/types.ts';
import AudioEngineMock from '../__mocks__/AudioEngine.ts';
import AudioTargetMock from '../__mocks__/AudioTarget.ts';

const testEffect = (EffectClass: EffectConstructor, effectDepth: number): void => {
    describe(EffectClass.name, () => {
        it('has the expected methods', () => {
            expect('DEFAULT_VALUE' in EffectClass.prototype).toBe(true);
            expect(typeof EffectClass.prototype.initialize).toBe('function');
            expect(typeof EffectClass.prototype.set).toBe('function');
            expect(typeof EffectClass.prototype.update).toBe('function');
            expect(typeof EffectClass.prototype.clear).toBe('function');
            expect(typeof EffectClass.prototype.connect).toBe('function');
            expect(typeof EffectClass.prototype.dispose).toBe('function');
        });

        it('connects through the chain', () => {
            const engine = new AudioEngineMock();
            const target = new AudioTargetMock();
            let effect = new EffectClass(engine, target, null);

            target.inputNode._test('stall', 'message does not move');
            expect(target.inputNode._result()?.depth).toBe(0);
            expect(engine.inputNode._result()).toBeFalsy();
            expect(engine.inputNode.connected).toBeNull();

            effect.dispose();
            effect = new EffectClass(engine, target, null);
            const effect2 = new EffectClass(engine, target, effect);
            effect2.connect(engine);
            effect.connect(effect2);

            target.inputNode._test('move', 'message does move');
            expect(target.inputNode._result()).toBeFalsy();
            expect(engine.inputNode._result()?.depth).toBe(1);
            expect(engine.inputNode.connectedFrom.length).toBeGreaterThan(0);
        });

        it('patches in and out over its lifecycle', () => {
            const engine = new AudioEngineMock();
            const target = new AudioTargetMock();
            const effect = new EffectClass(engine, target, null);
            const effect2 = new EffectClass(engine, target, effect);

            target.inputNode._test('stall', 'message does not move');
            expect(target.inputNode._result()?.depth).toBe(0);
            expect(engine.inputNode._result()).toBeFalsy();
            expect(engine.inputNode.connected).toBeNull();

            effect2.connect(engine);
            effect.connect(effect2);

            target.inputNode._test('move', 'message does move');
            expect(target.inputNode._result()).toBeFalsy();
            expect(engine.inputNode._result()?.depth).toBe(1);
            expect(engine.inputNode.connectedFrom.length).toBeGreaterThan(0);

            effect.set(effect.DEFAULT_VALUE - 1);

            target.inputNode._test('move', 'message does move');
            expect(target.inputNode._result()).toBeFalsy();
            expect(engine.inputNode._result()?.depth).toBe(1 + effectDepth);
            expect(engine.inputNode.connectedFrom.length).toBeGreaterThan(0);

            effect2.set(effect2.DEFAULT_VALUE - 1);

            target.inputNode._test('move', 'message does move');
            expect(target.inputNode._result()).toBeFalsy();
            expect(engine.inputNode._result()?.depth).toBe(1 + (2 * effectDepth));
            expect(engine.inputNode.connectedFrom.length).toBeGreaterThan(0);

            effect.clear();

            target.inputNode._test('move', 'message does move');
            expect(target.inputNode._result()).toBeFalsy();
            expect(engine.inputNode._result()?.depth).toBe(1 + effectDepth);
            expect(engine.inputNode.connectedFrom.length).toBeGreaterThan(0);

            effect2.clear();

            target.inputNode._test('move', 'message does move');
            expect(target.inputNode._result()).toBeFalsy();
            expect(engine.inputNode._result()?.depth).toBe(1);
            expect(engine.inputNode.connectedFrom.length).toBeGreaterThan(0);
        });

        it('does not call _set when the value does not change', () => {
            const engine = new AudioEngineMock();
            const target = new AudioTargetMock();
            const effect = new EffectClass(engine, target, null);

            let setCalledTimes = 0;
            const originalSet = effect._set.bind(effect);
            effect._set = (newValue: number): void => {
                setCalledTimes++;
                originalSet(newValue);
            };

            effect.set(effect.DEFAULT_VALUE);
            effect.set(effect.DEFAULT_VALUE);
            effect.set(effect.DEFAULT_VALUE);
            expect(setCalledTimes).toBe(0);

            effect.set(108);
            expect(setCalledTimes).toBe(1);
            effect.set(108);
            effect.set(108);
            effect.set(108);
            expect(setCalledTimes).toBe(1);

            effect.set(-1);
            expect(setCalledTimes).toBe(2);
            effect.set(-1);
            effect.set(-1);
            expect(setCalledTimes).toBe(2);
        });
    });
};

testEffect(PanEffect, 3);
testEffect(PitchEffect, 0);
testEffect(VolumeEffect, 1);
