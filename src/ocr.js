// Texterkennung für Bons mit Tesseract.js – läuft komplett im Browser.
// Das Foto verlässt das Gerät nicht. Geladen werden nur Programm und deutsches
// Sprachmodell (~1,3 MB) vom CDN, beim ersten Scan; danach liegen sie im Browser-Cache.

const TESSERACT = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const LANG_PATH = 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/deu@1.0.0/4.0.0_best_int';
const MAX_SIDE = 1800;

let workerPromise = null;
let onProgress = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (globalThis.Tesseract) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error('Texterkennung konnte nicht geladen werden.'));
    document.head.append(s);
  });
}

function getWorker() {
  workerPromise ||= loadScript(TESSERACT).then(() =>
    globalThis.Tesseract.createWorker('deu', 1, {
      langPath: LANG_PATH,
      logger: (m) => { if (m.status === 'recognizing text' && onProgress) onProgress(m.progress); },
    }));
  workerPromise.catch(() => { workerPromise = null; });
  return workerPromise;
}

/** Foto verkleinern, in Graustufen umwandeln und Kontrast anheben: liest sich für OCR deutlich besser. */
async function prepare(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0, c.width, c.height);
  const img = g.getImageData(0, 0, c.width, c.height);
  const px = img.data;
  for (let i = 0; i < px.length; i += 4) {
    const y = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    const v = Math.max(0, Math.min(255, (y - 128) * 1.5 + 128));
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** @param progress Callback mit Fortschritt 0..1 */
export async function recognize(file, progress) {
  onProgress = progress;
  const [worker, canvas] = await Promise.all([getWorker(), prepare(file)]);
  const { data } = await worker.recognize(canvas);
  onProgress = null;
  return data.text;
}
