# @sailfish/audio

The audio engine used by Sailfish Studio: it plays sounds, applies audio
effects (pan, pitch and volume) and drives playback for the VM.

The package ships TypeScript source directly and is consumed by the other
Sailfish Studio packages through its `src/index.ts` entry point.

## Install

```bash
bun install
```

## Scripts

| Command | Description |
| --- | --- |
| `bun run typecheck` | Type-check with `tsc --noEmit` (strict) |
| `bun run test` | Run the Vitest suite |
| `bun run test:watch` | Run Vitest in watch mode |

## Usage

```ts
import AudioEngine from '@sailfish/audio';

const engine = new AudioEngine(); // or pass an AudioContext
const bank = engine.createBank();
const player = await engine.decodeSoundPlayer({data: soundData});
if (player) {
    bank.addSoundPlayer(player);
}
```

The engine only depends on the structural subset of the Web Audio API
declared in `src/types.ts`, so it can also run against the lightweight fake
audio context used by the tests.

## License

BSD-3-Clause. See [LICENSE](LICENSE).
