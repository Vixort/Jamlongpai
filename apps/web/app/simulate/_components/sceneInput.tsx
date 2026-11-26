import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Mouse input for the 3D scenes, kept out of three.js' own event system.
 *
 * R3F raycasts every object with a handler on each wheel, pointerdown, pointerup and click. With
 * the whole city under one `onClick` that was ~90 ms per wheel notch, which is why zooming and the
 * start of a drag stuttered with a mouse but not with touch (pinch fires no wheel events).
 * Here a click is raycast once, after the button comes up without the pointer moving, and the
 * wheel never raycasts at all.
 */

type Controls = { target: THREE.Vector3; update: () => void; minDistance: number; maxDistance: number };

/** Meshes worth hitting: skips instanced details (trees, clutter), lines and sprites. */
function pickable(root: THREE.Object3D) {
  const out: THREE.Object3D[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !(o as THREE.InstancedMesh).isInstancedMesh && o.visible) out.push(o);
  });
  return out;
}

/** Calls `onPick(x, y)` (scene metres, y north) when the user clicks, not drags, on `target`. */
export function ClickPick({
  target,
  onPick,
}: {
  target: RefObject<THREE.Object3D | null>;
  onPick: (x: number, y: number) => void;
}) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const pick = useRef(onPick);
  pick.current = onPick;
  useEffect(() => {
    const el = gl.domElement;
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let down: [number, number] | null = null;
    const onDown = (e: PointerEvent) => {
      down = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null;
    };
    // On the window: the camera controls capture the pointer, so the canvas may not see the `up`.
    const onUp = (e: PointerEvent) => {
      const d = down;
      down = null;
      const root = target.current;
      if (!d || !root || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 6) return;
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(pickable(root), false)[0];
      if (hit) pick.current(hit.point.x, -hit.point.z);
    };
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, [gl, camera, target]);
  return null;
}

/** Wheel delta in pixels, whatever unit the browser reports. */
function wheelPx(e: WheelEvent) {
  return e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
}

/**
 * Smooth wheel zoom: each notch sets a goal distance and the camera eases towards it over a few
 * frames, instead of OrbitControls' jump per notch. Touch pinch still goes to OrbitControls.
 * `zoomRef` (the + / − buttons) eases the same way.
 */
export function SmoothZoom({ zoomRef }: { zoomRef?: { current: ((dir: 1 | -1) => void) | null } }) {
  const gl = useThree((s) => s.gl);
  const connected = useThree((s) => s.events.connected) as HTMLElement | undefined;
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as Controls | null;
  const invalidate = useThree((s) => s.invalidate);
  const goal = useRef<number | null>(null);
  const off = useRef(new THREE.Vector3());

  useEffect(() => {
    if (!controls) return;
    const aim = (factor: number) => {
      const now = goal.current ?? camera.position.distanceTo(controls.target);
      goal.current = THREE.MathUtils.clamp(now * factor, controls.minDistance, controls.maxDistance);
      invalidate();
    };
    // Capture on the element R3F and OrbitControls listen on runs before both of them.
    const host = connected ?? gl.domElement.parentElement ?? gl.domElement;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      // Trackpad pinch arrives as ctrl+wheel with small deltas.
      const px = THREE.MathUtils.clamp(wheelPx(e), -300, 300);
      aim(Math.exp(px * (e.ctrlKey ? 0.01 : 0.0012)));
    };
    host.addEventListener('wheel', onWheel, { capture: true, passive: false });
    if (zoomRef) zoomRef.current = (dir) => aim(dir > 0 ? 0.8 : 1.25);
    return () => {
      host.removeEventListener('wheel', onWheel, { capture: true });
      if (zoomRef) zoomRef.current = null;
    };
  }, [gl, connected, camera, controls, invalidate, zoomRef]);

  // Before OrbitControls' own update (priority -1), so damping and the zoom share one frame.
  useFrame((_, dt) => {
    const g = goal.current;
    if (g === null || !controls) return;
    const o = off.current.copy(camera.position).sub(controls.target);
    const d = o.length();
    let next = d + (g - d) * (1 - Math.exp(-Math.min(dt, 0.1) * 14));
    if (Math.abs(next - g) < d * 0.002) {
      next = g;
      goal.current = null;
    }
    camera.position.copy(controls.target).add(o.setLength(next));
    invalidate();
  }, -2);
  return null;
}
