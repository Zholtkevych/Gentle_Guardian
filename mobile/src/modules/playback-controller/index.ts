/**
 * PlaybackController
 *
 * Pauses and resumes media playing in the foreground app using platform
 * system-level media controls.
 *
 * On iOS   — uses the AVAudioSession `secondaryAudioShouldBeSilencedHint`
 *             / `AVRemoteCommandCenter` approach via a custom native module
 *             (ios/GGPlaybackModule.swift) registered as NativeModules.GGPlayback.
 *
 * On Android — sends a broadcast intent equivalent to a headset button
 *               press (KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE) via the
 *               AudioManager.dispatchMediaKeyEvent API, exposed through
 *               a custom native module (android/…/GGPlaybackModule.kt)
 *               as NativeModules.GGPlayback.
 *
 * The native modules are intentionally thin — they receive a simple
 * "pause" or "resume" call and translate it to the correct OS-level API.
 * This approach does not require any integration with the child's video
 * app; it works system-wide for any app that responds to media keys
 * (YouTube, Netflix, Disney+, etc.).
 *
 * Fallback: if the native module is not available (e.g. Expo Go dev build
 * without the custom module compiled), a warning is logged and the call
 * is a no-op so the rest of the monitoring stack still works.
 */

import { NativeModules, Platform } from 'react-native';

interface GGPlaybackNative {
  pause(): Promise<void>;
  resume(): Promise<void>;
}

const native = NativeModules.GGPlayback as GGPlaybackNative | undefined;

function warn(method: string): void {
  // Only warn in __DEV__ to avoid log noise in production
  if (__DEV__) {
    console.warn(
      `[PlaybackController] Native module GGPlayback not found. ` +
      `${method}() is a no-op. ` +
      `Did you rebuild the native app after adding the module?`,
    );
  }
}

export const PlaybackController = {
  async pause(): Promise<void> {
    if (!native) { warn('pause'); return; }
    try {
      await native.pause();
    } catch (e) {
      if (__DEV__) console.warn('[PlaybackController] pause() threw:', e);
    }
  },

  async resume(): Promise<void> {
    if (!native) { warn('resume'); return; }
    try {
      await native.resume();
    } catch (e) {
      if (__DEV__) console.warn('[PlaybackController] resume() threw:', e);
    }
  },

  /** Platform the controller is running on — for informational use. */
  get platform(): 'ios' | 'android' {
    return Platform.OS === 'ios' ? 'ios' : 'android';
  },
};
