// Keyboard + mouse input. Keys are a held set plus an edge-triggered
// "pressed this frame" set, so Space fires one ping per press.
export function createInput() {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) {
      keys.add(e.code);
      pressed.add(e.code);
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  window.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  window.addEventListener('mousedown', (e) => { if (e.button === 0) mouse.down = true; });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  return {
    keys,
    pressed,
    mouse,
    consume(code) {
      const had = pressed.has(code);
      if (had) pressed.delete(code);
      return had;
    },
    endFrame() {
      pressed.clear();
    },
  };
}
