/* FORGE pose worker. Finds 33 body points in one camera picture, on this phone, off the main thread.
   The picture is thrown away as soon as it is read. This file can only load FORGE's own files: every other address is refused. */
const own = u => new URL(u, self.location.href).origin === self.location.origin, get = self.fetch.bind(self);
self.fetch = (u, o) => own(u && u.url || u) ? get(u, o) : Promise.reject(new Error('blocked'));
self.XMLHttpRequest = self.WebSocket = self.EventSource = undefined; try { navigator.sendBeacon = () => false; } catch { /* not in workers */ }

let pose = null, last = 0;
const at = f => new URL('./pose/' + f, self.location.href).href;
async function load() {
  const { PoseLandmarker } = await import('./pose/engine.mjs'), files = { wasmLoaderPath: at('vision_wasm_module_internal.js'), wasmBinaryPath: at('vision_wasm_module_internal.wasm') };
  const make = delegate => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: at('pose_landmarker_lite.task'), delegate }, runningMode: 'VIDEO', numPoses: 2, minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5 });
  /* where the browser draws in software, the 'graphics chip' route takes about ten times as long per picture as the processor */
  const soft = () => { try { const g = new OffscreenCanvas(1, 1).getContext('webgl2'); if (!g) return true; const x = g.getExtension('WEBGL_debug_renderer_info'); return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); } catch { return false; } };
  if (soft()) { pose = await make('CPU'); return 'CPU'; }
  try { pose = await make('GPU'); return 'GPU'; } catch { pose = await make('CPU'); return 'CPU'; }
}
self.onmessage = async ({ data: m }) => {
  if (m.load) { try { self.postMessage({ ready: await load() }); } catch (e) { self.postMessage({ failed: String(e && e.message || e) }); } return; }
  if (!m.frame) return;
  try {
    const t = Math.max(last + 1, Math.round(m.t)), a = performance.now(); last = t; const r = pose.detectForVideo(m.frame, t), flat = l => l.map(p => [p.x, p.y, p.z, p.visibility]);
    self.postMessage({ t: m.t, ms: performance.now() - a, people: r.landmarks.map((l, i) => ({ xy: flat(l), m: flat(r.worldLandmarks[i]) })) });
  } catch (e) { self.postMessage({ t: m.t, people: [], failed: String(e && e.message || e) }); } finally { m.frame.close(); }
};
