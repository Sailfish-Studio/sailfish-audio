import StartAudioContext from '@sailfish/startaudiocontext';
import type {AudioContextLike} from './types.ts';

// StartAudioContext assumes that we are in a window/document setting and messes
// with the unit tests, this is our own version just checking to see if we have
// a global document to listen to before we even try to "start" it. Our test
// audio context is started by default.
const startAudioContext = (context: AudioContextLike): void => {
    if (typeof document !== 'undefined') {
        StartAudioContext(context);
    }
};

export default startAudioContext;
