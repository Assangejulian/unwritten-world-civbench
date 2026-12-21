// A render target changes the game scene, never the desktop or the CSS coordinate system.
const key = 'hex.display.resolution';
export const resolutions = ['auto', '1280x720', '1600x900', '1920x1080', '2560x1440', '3840x2160'];
let choice = 'auto';
try {
  const saved = localStorage.getItem(key);
  if (resolutions.includes(saved)) choice = saved;
} catch { /* Private browsing still supports a session-only choice. */ }

export const resolution = () => choice;
export function setResolution(value) {
  if (!resolutions.includes(value)) return;
  choice = value;
  try { localStorage.setItem(key, value); } catch {}
}

export function scenePixelRatio(width, height, nativeRatio) {
  if (choice === 'auto' || width < 1 || height < 1) return Math.min(nativeRatio || 1, 2);
  const [long, short] = choice.split('x').map(Number);
  return Math.min(long / Math.max(width, height), short / Math.min(width, height));
}