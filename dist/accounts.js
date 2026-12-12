import { validateRecords } from './crypto.js';

const SECTIONS = new Set(['vault', 'real', 'test']);
const SECTION_LABELS = Object.freeze({ vault: 'Importants', real: 'Secondaires', test: 'Jetables' });
const OPTIONAL_STRINGS = ['email', 'url', 'notes'];

/** Accept an absolute HTTPS URL without embedded credentials or parser ambiguities. */
export function safeUrl(input) {
  if (typeof input !== 'string' || input.length > 2048) return null;
  const value = input.trim();
  if (!/^https:\/\//i.test(value) || /[\u0000-\u0020\u007f\\]/u.test(value)) return null;
  // An empty userinfo segment (https://@example.com) is rejected as well.
  const authority = value.slice(value.indexOf('//') + 2).split(/[/?#]/u, 1)[0];
  if (!authority || authority.includes('@')) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password || url.port) return null;
    return url.href;
  } catch { return null; }
}

/** Preserve the on-disk v1 record schema and fill only optional UI defaults. */
export function normalizeRecords(value) {
  validateRecords(value);
  const normalized = value.map(record => {
    if (!SECTIONS.has(record.section) || typeof record.title !== 'string' || !record.title.trim() || typeof record.password !== 'string') {
      throw new Error('Sauvegarde incompatible : champs de compte manquants.');
    }
    for (const key of ['favorite', 'mfa']) {
      if (Object.hasOwn(record, key) && typeof record[key] !== 'boolean') throw new Error('Sauvegarde incompatible : indicateur de compte invalide.');
    }
    for (const key of ['createdAt', 'updatedAt']) {
      if (Object.hasOwn(record, key) && typeof record[key] !== 'string' && !(typeof record[key] === 'number' && Number.isFinite(record[key]))) {
        throw new Error('Sauvegarde incompatible : date de compte invalide.');
      }
    }
    if (Object.hasOwn(record, 'deletedAt')) {
      const time = typeof record.deletedAt === 'string' ? Date.parse(record.deletedAt) : NaN;
      if (!Number.isFinite(time) || new Date(time).toISOString() !== record.deletedAt) {
        throw new Error('Sauvegarde incompatible : date de corbeille invalide.');
      }
    }
    if (Object.hasOwn(record, 'pendingPassword') &&
        (typeof record.pendingPassword !== 'string' || !record.pendingPassword || record.pendingPassword.length > 1024)) {
      throw new Error('Sauvegarde incompatible : mot de passe en attente invalide.');
    }
    const result = { ...record, favorite: record.favorite ?? false, mfa: record.mfa ?? false };
    for (const key of OPTIONAL_STRINGS) result[key] = record[key] ?? '';
    return result;
  });
  // Defaults still obey the existing limits, including record key count and size.
  return validateRecords(normalized);
}

/** A local hygiene check, never a breached-password or account-security verdict. */
export function auditRecords(value) {
  const records = normalizeRecords(value);
  const passwords = new Map();
  for (const record of records) {
    // Empty values are missing secrets, rather than a reused nonempty password.
    if (record.password) passwords.set(record.password, (passwords.get(record.password) ?? 0) + 1);
  }
  const counts = { duplicate: 0, short: 0, noMfa: 0, missingUrl: 0 };
  const issues = [];
  for (const record of records) {
    const reasons = [];
    if ((passwords.get(record.password) ?? 0) > 1) reasons.push('duplicate');
    if (Array.from(record.password).length < 16) reasons.push('short');
    if (record.mfa !== true) reasons.push('noMfa');
    if (!safeUrl(record.url)) reasons.push('missingUrl');
    for (const reason of reasons) counts[reason]++;
    if (reasons.length) issues.push({ id: record.id, title: record.title, category: SECTION_LABELS[record.section], section: record.section, reasons });
  }
  return {
    total: records.length,
    issueCount: Object.values(counts).reduce((sum, count) => sum + count, 0),
    affectedCount: issues.length,
    duplicateCount: counts.duplicate,
    duplicateGroups: [...passwords.values()].filter(count => count > 1).length,
    counts,
    issues,
  };
}

// Only exact official hostnames or their subdomains match. No favicon requests.
const SERVICES = [
  { id: 'google', name: 'Google', color: '#4285f4', domains: ['google.com', 'google.fr', 'google.co.uk', 'google.de', 'gmail.com'] },
  { id: 'outlook', name: 'Outlook', color: '#0078d4', domains: ['outlook.com', 'outlook.fr', 'live.com', 'live.fr', 'hotmail.com', 'hotmail.fr'] },
  { id: 'microsoft', name: 'Microsoft', color: '#737373', domains: ['microsoft.com', 'microsoftonline.com', 'office.com', 'office365.com', 'xbox.com'] },
  { id: 'proton', name: 'Proton', color: '#6d4aff', domains: ['proton.me', 'protonmail.com', 'protonmail.ch', 'protonvpn.com'] },
  { id: 'github', name: 'GitHub', color: '#24292f', domains: ['github.com'] },
  { id: 'discord', name: 'Discord', color: '#5865f2', domains: ['discord.com', 'discordapp.com'] },
  { id: 'steam', name: 'Steam', color: '#1b4c70', domains: ['steampowered.com', 'steamcommunity.com'] },
  { id: 'spotify', name: 'Spotify', color: '#1db954', domains: ['spotify.com'] },
  { id: 'netflix', name: 'Netflix', color: '#e50914', domains: ['netflix.com'] },
  { id: 'amazon', name: 'Amazon', color: '#b56b00', domains: ['amazon.com', 'amazon.fr', 'amazon.co.uk', 'amazon.de', 'amazon.es', 'amazon.it', 'amazon.ca', 'amazon.co.jp', 'amazon.com.au'] },
  { id: 'apple', name: 'Apple', color: '#555555', domains: ['apple.com', 'icloud.com'] },
  { id: 'reddit', name: 'Reddit', color: '#ff4500', domains: ['reddit.com'] },
  { id: 'facebook', name: 'Facebook', color: '#0866ff', domains: ['facebook.com'] },
  { id: 'instagram', name: 'Instagram', color: '#c13584', domains: ['instagram.com'] },
  { id: 'twitch', name: 'Twitch', color: '#9146ff', domains: ['twitch.tv'] },
  { id: 'linkedin', name: 'LinkedIn', color: '#0a66c2', domains: ['linkedin.com'] },
  { id: 'paypal', name: 'PayPal', color: '#003087', domains: ['paypal.com'] },
  { id: 'cloudflare', name: 'Cloudflare', color: '#d97600', domains: ['cloudflare.com'] },
];

export function getService(input, title = '') {
  const url = safeUrl(input);
  // Strip a DNS root dot for matching a hostname such as accounts.google.com.
  const hostname = url ? new URL(url).hostname.toLowerCase().replace(/\.$/u, '') : '';
  const service = SERVICES.find(candidate => candidate.domains.some(domain => hostname === domain || hostname.endsWith(`.${domain}`)));
  if (service) return { id: service.id, name: service.name, color: service.color, initial: Array.from(service.name)[0], url, logo: `/logos/${service.id}.svg` };
  const name = (typeof title === 'string' && title.trim()) || hostname || 'Compte';
  return { id: 'generic', name, color: '#657389', initial: Array.from(name)[0].toLocaleUpperCase('fr'), url, logo: null };
}
