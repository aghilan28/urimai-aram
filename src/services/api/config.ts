export type ApiMode = 'demo' | 'api';

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();

function isPrivateOrLocalHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h.startsWith('192.168.') ||
    h.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(h)
  );
}

function resolveBaseUrl(raw?: string): string {
  if (!raw) return '';
  const cleaned = raw.replace(/\/$/, '');
  try {
    const parsed = new URL(cleaned);
    if (import.meta.env.PROD) {
      // Production builds must never depend on localhost/LAN IPs and must use HTTPS.
      if (isPrivateOrLocalHost(parsed.hostname) || parsed.protocol !== 'https:') {
        return '';
      }
      return cleaned;
    }
    if (typeof window !== 'undefined' && window.location?.hostname) {
      const pageHost = window.location.hostname;
      const isLocalPage = pageHost === 'localhost' || pageHost === '127.0.0.1';
      if (!isLocalPage && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
        parsed.hostname = pageHost;
        return parsed.toString().replace(/\/$/, '');
      }
    }
  } catch {
    return import.meta.env.PROD ? '' : cleaned;
  }
  return cleaned;
}

const resolvedBaseUrl = resolveBaseUrl(rawBaseUrl);

export const apiConfig = {
  baseUrl: resolvedBaseUrl,
  mode: resolvedBaseUrl ? ('api' as ApiMode) : ('demo' as ApiMode),
};

export function assertApiConfigured(): void {
  if (!apiConfig.baseUrl) throw new Error('API mode is not configured.');
}
