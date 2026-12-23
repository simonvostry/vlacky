// The same build manifest is embedded in the UI and the authentication proxy.
const versions: Record<string, string> = JSON.parse(process.env.VLACKY_IMAGE_VERSIONS ?? '{}');

export function imageUrl(path: string) {
  const version = versions[path];
  return version && Object.hasOwn(versions, path) ? `${path}?v=${version}` : path;
}

export function isCurrentImage(path: string, version: string | null) {
  return !!version && Object.hasOwn(versions, path) && versions[path] === version;
}
