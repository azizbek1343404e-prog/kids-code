/** Files an address of a user site may mean, best first. "/about" finds about.html or about/index.html. */
export function candidates(pathname: string): string[] {
  let path: string;
  try {
    path = decodeURIComponent(pathname).normalize('NFC').replace(/^\/+/, '');
  } catch {
    return [];
  }
  return path === '' || path.endsWith('/') ? [`${path}index.html`] : [path, `${path}.html`, `${path}/index.html`];
}
