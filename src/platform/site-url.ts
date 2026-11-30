export function httpUrl(value?: string): URL | undefined {
  const url = value ? URL.parse(value) : null;
  if (url && ['http:', 'https:'].includes(url.protocol)) return url;
}

export function hostPattern(url: URL) {
  return `${url.protocol}//${url.hostname}/*`;
}
