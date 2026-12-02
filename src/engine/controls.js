/**
 * Control schemes are swappable. A scheme is { label, description, reticle(engine)->{x,y} (NDC), swipeEMP?, onDrag?(e,dx,dy), onKey?(e,key,down,ev)->handled, update?(e,dt) }.
 * Register your own (gyro, gamepad, tap-to-lock, always-on-rails...) and select it with settings.controlMode = '<id>'.
 */
export const CONTROL_SCHEMES = {};
export function registerControlScheme(id, scheme) { return (CONTROL_SCHEMES[id] = { id, swipeEMP: false, ...scheme }); }
const ARROWS = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };

registerControlScheme('cinematic', {
  label: 'Cinematic', description: 'Directed camera. You steer a reticle that auto-fires on target. Drag to peek a little left / right.',
  reticle: (e) => e.reticle,
  onDrag: (e, dx, dy) => { e._nudge(dx, dy); const s = e.cfg.settings || {}, k = s.sensitivity || 1; e.locomotion.nudgeLook(dx * k * (s.invertX ? -1 : 1), dy * k * (s.invertY ? -1 : 1)); },
  onKey: (e, k, down) => { if (!down || !ARROWS[k]) return false; e._nudge(ARROWS[k][0] * 45, ARROWS[k][1] * 45); const s = e.cfg.settings || {}, sk = s.sensitivity || 1; e.locomotion.nudgeLook(ARROWS[k][0] * 45 * sk * (s.invertX ? -1 : 1), ARROWS[k][1] * 45 * sk * (s.invertY ? -1 : 1)); return true; },
  update: (e, dt) => { e._director(dt); e._reticleDrift(dt); },
});
registerControlScheme('manual', {
  label: 'Manual', description: 'You turn the camera yourself (full 360 degrees), with optional auto-turn assist.',
  swipeEMP: true, reticle: () => ({ x: 0, y: 0 }),
  onDrag: (e, dx, dy) => { const s = e.cfg.settings || {}, k = s.sensitivity || 1; e.locomotion.look(dx * k * (s.invertX ? -1 : 1), dy * k * (s.invertY ? -1 : 1)); },
  onKey: (e, k, down) => { if (!down || !ARROWS[k]) return false; const s = (e.cfg.settings && e.cfg.settings.sensitivity) || 1; e.locomotion.look(ARROWS[k][0] * 55 * s, ARROWS[k][1] * 40 * s); return true; },
  update: (e, dt) => { e.locomotion.smoothRate = 14; e.locomotion.maxRate = 99; e._assistLook(dt); },
});
