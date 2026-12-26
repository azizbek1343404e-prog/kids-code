/** Runs once when the server starts: wrong settings stop it at once with a readable message. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { env, isHttps } = await import('@/config/env');
  const settings = env();
  if (settings.APP_ENV !== 'production') return;
  if (!isHttps()) console.warn('[start] APP_URL is not https. Session cookies are not protected in transit.');
  if (settings.TRUSTED_PROXY_HOPS === 0) console.warn('[start] TRUSTED_PROXY_HOPS is 0. Rate limits per address can be avoided.');
  const app = new URL(settings.APP_URL).hostname;
  const sites = settings.SITES_HOST.split(':')[0] ?? '';
  if (app.endsWith(sites) || sites.endsWith(app)) {
    console.warn('[start] SITES_HOST must be a different registered domain than APP_URL. See HANDOVER.md, Known risks.');
  }
}
