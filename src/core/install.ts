// The new core's systems, installed before the legacy game loads: what the legacy code calls by global name
// (music, validateMusic) is defined here and reads the legacy globals lazily, after the bundle has run.
import { installMusic } from '../legacy/music-bridge.ts';
import { installCamera } from '../legacy/camera-bridge.ts';

export function installCore(): void {
  installMusic();
  installCamera();
}
