import { homedir } from 'node:os';
import { isAbsolute, relative, resolve } from 'node:path';

function positiveLimit(name: string, fallback: number, max: number) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < 1 || value > max) {
    throw new Error(`${name} must be an integer between 1 and ${max}.`);
  }
  return value;
}

export function mediaConfig() {
  const directory =
    process.env.MEDIA_DIRECTORY?.trim() ||
    (process.env.NODE_ENV === 'production'
      ? ''
      : resolve(homedir(), '.local/share/himalayan-crest/media'));
  if (!isAbsolute(directory))
    throw new Error('MEDIA_DIRECTORY must be an absolute path.');
  const apiRoot = resolve(
    __dirname,
    __dirname.endsWith('/dist/src/media') ? '../../..' : '../..',
  );
  const insideApi = relative(apiRoot, resolve(directory));
  if (!insideApi || (!insideApi.startsWith('../') && !isAbsolute(insideApi)))
    throw new Error('MEDIA_DIRECTORY must be outside the API application.');
  return {
    directory: resolve(directory),
    maxBytes: positiveLimit(
      'MEDIA_MAX_BYTES',
      8 * 1024 * 1024,
      16 * 1024 * 1024,
    ),
    maxDimension: positiveLimit('MEDIA_MAX_DIMENSION', 4096, 8192),
    maxPixels: positiveLimit('MEDIA_MAX_PIXELS', 16_000_000, 25_000_000),
  };
}
