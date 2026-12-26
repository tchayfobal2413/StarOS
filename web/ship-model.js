// The 3D view of the ship flown, on the Vol page and at the first opening: the scene, and the model from the
// bridge's models/ folder when one matches the ship.

import { useEffect, useRef, useState } from './vendor/preact-hooks.js';

import { ShipScene } from './scene.js';
import { modelFor } from './models.js';

let boarded = null; // the ship whose arrival was already shown
export const leaveShip = () => { boarded = null; };

/** Draws `vehicle` in `container` (a ref), firing when `snapshot` reports recoil and with what threatens it
 *  (`combat`, combat.js); returns how its model stands: {state: 'none' | 'loading' | 'ready' | 'error', file}. */
export function useShipModel(container, vehicle, snapshot = null, combat = null) {
  const scene = useRef(null);
  useEffect(() => {
    scene.current = new ShipScene(container.current);
    return () => scene.current.dispose();
  }, []);
  useEffect(() => scene.current?.update(vehicle), [vehicle]);
  // Each snapshot counts, even with the same recoil: the guns stop shortly after the last one.
  useEffect(() => scene.current?.fire(snapshot?.gunfire ?? 0), [snapshot]);

  useEffect(() => { if (combat) scene.current?.threaten(combat); }, [combat?.missile, combat?.hits]);

  const [model, setModel] = useState({ state: 'none' });
  const shipKey = vehicle ? `${vehicle.name}|${vehicle.className}` : '';
  const arrive = () => {
    if (!shipKey || boarded === shipKey) return;
    boarded = shipKey;
    scene.current.board();
  };
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const found = await modelFor(vehicle);
      if (cancelled) return;
      if (!found) {
        setModel({ state: 'none' });
        await scene.current.useModel(null);
        arrive();
        return;
      }
      setModel({ state: 'loading', file: found.file });
      try {
        await scene.current.useModel(found.url, found.options);
        if (!cancelled) { setModel({ state: 'ready', file: found.file }); arrive(); }
      } catch (error) {
        console.error(error);
        if (!cancelled) setModel({ state: 'error', file: found.file });
        await scene.current.useModel(null);
      }
    })();
    return () => { cancelled = true; };
  }, [shipKey]);
  return model;
}
