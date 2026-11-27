// Keyboard and mouse state for the game. The world reads a plain intent object
// each step (move direction, jump, hide, sprint), so the same world can be
// driven by a player, by the screenshot autopilot, or by a test.

/** The keys the game listens to, mapped to intent flags. */
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
  ArrowDown: 'hide', KeyS: 'hide',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
};

/** Create the input tracker bound to a canvas: keys, clicks, and screen buttons. */
export function createInput(canvas) {
  const held = { left: false, right: false, jump: false, hide: false, sprint: false };
  const pressed = new Set(); // codes that went down since the last consumePresses call
  const clicks = []; // canvas-space points clicked since the last consumeClicks call

  function toCanvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  window.addEventListener('keydown', (event) => {
    const flag = KEYMAP[event.code];
    if (flag) {
      held[flag] = true;
      if (!event.repeat) pressed.add(event.code);
      event.preventDefault();
    } else if (event.code === 'Enter' || event.code === 'KeyM' || event.code === 'KeyP') {
      if (!event.repeat) pressed.add(event.code);
    }
  });
  window.addEventListener('keyup', (event) => {
    const flag = KEYMAP[event.code];
    if (flag) held[flag] = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    clicks.push(toCanvasPoint(event));
  });

  return {
    held,
    /** True while the named intent flag is held down. */
    isHeld(flag) { return held[flag] === true; },
    /** The horizontal intent: -1 left, 0 still, 1 right. */
    moveDirection() { return (held.right ? 1 : 0) - (held.left ? 1 : 0); },
    /** Take (and clear) the key codes pressed since the last call. */
    consumePresses() { const out = [...pressed]; pressed.clear(); return out; },
    /** Take (and clear) the canvas points clicked since the last call. */
    consumeClicks() { const out = clicks.splice(0, clicks.length); return out; },
  };
}
