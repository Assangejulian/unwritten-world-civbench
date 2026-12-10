// Eight reusable poses per side of the published land/sea trade illustration.
// Units, route lifetime, and movement rules do not depend on this module.
export const TRADER_POSES = 8;
let atlasTask;

export function traderPose(time, routeId, still) {
  return still ? 0 : (Math.floor(time * 8) + routeId) & (TRADER_POSES - 1);
}

export function requestTraderAtlas(image) {
  // One atlas for every route and wrapped world copy. Unsupported workers keep
  // the original art; there is deliberately no synchronous baking fallback.
  return atlasTask ??= (async () => {
    if (typeof Worker !== 'function' || typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function') return null;
    let worker, bitmap;
    try {
      bitmap = await createImageBitmap(image);
      worker = new Worker(new URL('./trader-pose-worker.js', import.meta.url), {type:'module'});
      return await new Promise((resolve, reject) => {
        worker.onmessage = ({data}) => resolve(data);
        worker.onerror = reject;
        worker.onmessageerror = reject;
        worker.postMessage(bitmap, [bitmap]);
      });
    } catch { return null; }
    finally { bitmap?.close(); worker?.terminate(); }
  })();
}
