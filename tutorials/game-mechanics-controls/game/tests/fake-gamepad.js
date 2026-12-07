// Chrome only reports a gamepad that is plugged in, and none is plugged in here.
// This runs in the page before the game loads and replaces navigator.getGamepads()
// with one pad in the standard layout that the test controls through window.fakePad.
export function installFakeGamepad() {
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
  const pad = {
    id: 'Fake standard gamepad (Playwright)', index: 0, connected: true, mapping: 'standard',
    axes: [0, 0, 0, 0], buttons,
    // Phaser ignores a pad whose timestamp is older than the moment it first saw it.
    get timestamp() { return performance.now(); }
  };
  Object.defineProperty(navigator, 'getGamepads', { value: () => [pad, null, null, null] });
  window.fakePad = {
    button(index, down) { buttons[index] = { pressed: down, touched: down, value: down ? 1 : 0 }; },
    stick(x, y = 0) { pad.axes[0] = x; pad.axes[1] = y; }
  };
}

export const BUTTON = { A: 0, DPAD_LEFT: 14, DPAD_RIGHT: 15 };
