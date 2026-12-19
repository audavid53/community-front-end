// Minimal Gemini image client for the art pipeline.
// The API key is read at runtime and never written to the repo or logs.
import fs from 'node:fs';
import path from 'node:path';

const KEY_FILE = 'C:/Users/USER/Desktop/Git Projects/Aesyr/website/studio/.env.preview';
export const WORK_DIR = path.resolve('art-work');
export const DEFAULT_MODEL = 'gemini-3-pro-image';

function apiKey(): string {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  const raw = fs.readFileSync(KEY_FILE, 'utf8');
  const key = raw.match(/^\s*aistudio\s*=\s*(\S+)/m)?.[1];
  if (!key) throw new Error('No Gemini key: set GEMINI_API_KEY or add aistudio= to ' + KEY_FILE);
  return key;
}

export interface GenerateOptions {
  name: string; // file stem for the raw output in art-work/raw
  prompt: string;
  images?: Buffer[]; // PNG/WebP reference images
  aspectRatio?: '1:1' | '16:9' | '9:16' | '4:3' | '3:4' | '21:9';
  size?: '1K' | '2K' | '4K';
  model?: string;
}

function logCall(entry: Record<string, unknown>) {
  fs.mkdirSync(WORK_DIR, { recursive: true });
  fs.appendFileSync(path.join(WORK_DIR, 'calls.log'), JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n');
}

export function callCount(): number {
  try {
    return fs.readFileSync(path.join(WORK_DIR, 'calls.log'), 'utf8').trim().split('\n').filter(Boolean).length;
  } catch {
    return 0;
  }
}

const mime = (b: Buffer) => (b.subarray(0, 4).toString('hex') === '89504e47' ? 'image/png' : b.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : 'image/jpeg');

/** Generates one image and saves it under art-work/raw/<name>.png. Returns the PNG bytes. */
export async function generate(o: GenerateOptions): Promise<Buffer> {
  const model = o.model ?? DEFAULT_MODEL;
  const parts: unknown[] = [{ text: o.prompt }];
  for (const img of o.images ?? []) parts.push({ inline_data: { mime_type: mime(img), data: img.toString('base64') } });
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      responseModalities: ['IMAGE'],
      imageConfig: { aspectRatio: o.aspectRatio ?? '16:9', imageSize: o.size ?? '2K' },
    },
  };
  let lastErr = '';
  for (let attempt = 1; attempt <= 3; attempt++) {
    const started = Date.now();
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey() },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    logCall({ name: o.name, model, attempt, status: res.status, ms: Date.now() - started });
    if (!res.ok) {
      lastErr = `${res.status} ${text.slice(0, 400)}`;
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 4000 * attempt));
        continue;
      }
      throw new Error(lastErr);
    }
    const json = JSON.parse(text);
    const partsOut: { inlineData?: { data: string }; inline_data?: { data: string }; text?: string }[] = json.candidates?.[0]?.content?.parts ?? [];
    const imgPart = partsOut.find((p) => p.inlineData || p.inline_data);
    if (!imgPart) {
      lastErr = 'No image returned: ' + (partsOut.map((p) => p.text).join(' ') || json.candidates?.[0]?.finishReason || 'unknown');
      continue;
    }
    const buf = Buffer.from((imgPart.inlineData ?? imgPart.inline_data)!.data, 'base64');
    const out = path.join(WORK_DIR, 'raw', o.name + '.png');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, buf);
    return buf;
  }
  throw new Error(`Gemini failed for ${o.name}: ${lastErr}`);
}
