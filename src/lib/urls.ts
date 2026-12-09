// Finds links in a message and checks each one for well-known tricks.
// All checks are local: nothing is opened or sent anywhere.

export type UrlFlag =
  | 'shortener' | 'ip-host' | 'punycode' | 'userinfo' | 'lookalike'
  | 'odd-tld' | 'many-hyphens' | 'deep-subdomains' | 'plain-http';

export interface UrlInfo {
  raw: string;
  host: string;
  flags: UrlFlag[];
  /** the brand name that the link pretends to be, when flag "lookalike" is set */
  brand?: string;
  /** true when the host is on a known official domain (a brand domain or EXTRA_OFFICIAL) and no warning flag was raised */
  official: boolean;
}

const SHORTENERS = new Set(['bit.ly', 'tinyurl.com', 'cutt.ly', 't.co', 'is.gd', 'rb.gy', 'shorturl.at', 'goo.gl', 'ow.ly', 's.id', 'tiny.cc', 'rebrand.ly', 'bl.ink']);
const ODD_TLDS = new Set(['top', 'xyz', 'icu', 'click', 'cc', 'vip', 'site', 'online', 'live', 'shop', 'club', 'link', 'buzz', 'cfd', 'sbs', 'cyou', 'monster']);
const COMMON_TLDS = ['com', 'net', 'org', 'sa', 'info', 'co', 'me', 'ly', 'gl', 'ws', 'app', 'io', 'gov', 'edu', ...ODD_TLDS];

/**
 * Brand keyword -> official domains. The list is small and written by hand (verify before relying on it):
 * a link that mentions the brand but is not on one of its domains is a classic phishing trick.
 */
export const BRANDS: Record<string, string[]> = {
  absher: ['absher.sa'],
  nafath: ['nafath.sa'],
  tawakkalna: ['tawakkalna.sa'],
  alrajhi: ['alrajhibank.com.sa'],
  snb: ['snb.com.sa'],
  alahli: ['alahli.com', 'snb.com.sa'],
  riyadbank: ['riyadbank.com'],
  stc: ['stc.com.sa'],
  mobily: ['mobily.com.sa'],
  zain: ['sa.zain.com', 'zain.com'],
  aramex: ['aramex.com'],
  smsa: ['smsaexpress.com'],
  saudipost: ['spl.com.sa'],
  spl: ['spl.com.sa'],
  apple: ['apple.com'],
  paypal: ['paypal.com'],
  amazon: ['amazon.com', 'amazon.sa'],
  dhl: ['dhl.com'],
};

/** A few well-known meeting/service domains that are not tied to one brand. Hand-written: review before relying on it. */
const EXTRA_OFFICIAL = ['meet.google.com', 'zoom.us', 'teams.microsoft.com'];

function isOfficialHost(host: string): boolean {
  return [...Object.values(BRANDS).flat(), ...EXTRA_OFFICIAL].some((d) => onDomain(host, d));
}

const URL_RE = new RegExp(
  String.raw`(?:https?:\/\/|www\.)[^\s<>"'،]+|(?:[a-z0-9-]+\.)+(?:${COMMON_TLDS.join('|')})(?:\/[^\s<>"'،]*)?(?![a-z0-9-])`,
  'gi',
);

export function extractUrls(text: string): string[] {
  const found = text.match(URL_RE) ?? [];
  return [...new Set(found.map((u) => u.replace(/[.,;:!?)\]]+$/, '')))];
}

function hostOf(raw: string): { host: string; userinfo: boolean; http: boolean } {
  const http = /^http:\/\//i.test(raw);
  const noScheme = raw.replace(/^[a-z]+:\/\//i, '');
  const authority = noScheme.split(/[/?#]/)[0] ?? '';
  const userinfo = authority.includes('@');
  const host = (authority.split('@').pop() ?? '').split(':')[0]!.toLowerCase().replace(/^www\./, '');
  return { host, userinfo, http };
}

function onDomain(host: string, domain: string): boolean {
  return host === domain || host.endsWith('.' + domain);
}

export function analyzeUrl(raw: string): UrlInfo {
  const { host, userinfo, http } = hostOf(raw);
  const flags: UrlFlag[] = [];
  let brand: string | undefined;

  if (SHORTENERS.has(host)) flags.push('shortener');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) flags.push('ip-host');
  if (host.includes('xn--')) flags.push('punycode');
  if (userinfo) flags.push('userinfo');
  const labels = host.split('.');
  const tld = labels[labels.length - 1] ?? '';
  if (ODD_TLDS.has(tld)) flags.push('odd-tld');
  if ((host.match(/-/g) ?? []).length >= 3) flags.push('many-hyphens');
  if (labels.length >= 5) flags.push('deep-subdomains');
  if (http && !flags.includes('shortener')) flags.push('plain-http');

  for (const [name, domains] of Object.entries(BRANDS)) {
    // match the brand as a whole label part, e.g. "absher-verify.top" or "login.alrajhi-bank.xyz"
    const mentions = labels.some((l) => l === name || l.startsWith(name + '-') || l.endsWith('-' + name) || (name.length >= 6 && l.includes(name)));
    if (mentions && !domains.some((d) => onDomain(host, d))) {
      flags.push('lookalike');
      brand = name;
      break;
    }
  }
  return { raw, host, flags, brand, official: flags.length === 0 && isOfficialHost(host) };
}

export function analyzeUrls(text: string): UrlInfo[] {
  return extractUrls(text).map(analyzeUrl);
}
