// Refresh using the current catalogue rather than the historical one-off track list.
import prepareAudioCatalogue from './prepare-audio-assets.cjs';

try {
  await prepareAudioCatalogue();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
