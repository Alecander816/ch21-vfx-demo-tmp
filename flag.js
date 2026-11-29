/* Review-demo helper: turn the CH21 setting on, and avoid the product's
   low-end skip (≤2 GB / ≤2 cores) which would silently show nothing on a
   VM or some phones. The shipped product still honours that skip. */
globalThis.__ES_VFX_CH21_TEST__ = true;
try { localStorage.setItem('fc156.vfx_ch21.enabled', 'true'); } catch (e) {}
try {
  const n = navigator;
  if (!(Number(n.deviceMemory) > 2)) {
    Object.defineProperty(n, 'deviceMemory', { configurable: true, get: () => 8 });
  }
  if (!(Number(n.hardwareConcurrency) > 2)) {
    Object.defineProperty(n, 'hardwareConcurrency', { configurable: true, get: () => 8 });
  }
} catch (e) {}
