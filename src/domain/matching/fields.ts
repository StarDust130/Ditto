import { normalizeLabel } from '../profile/normalize';

const synonyms = {
  'full-name': ['name', 'full name', 'your name', 'applicant name'],
  'given-name': ['first name', 'given name', 'fname', 'forename'],
  'family-name': ['last name', 'family name', 'surname', 'lname'],
  email: ['email', 'e mail', 'email id', 'email address', 'contact email', 'personal email'],
  phone: ['phone', 'phone number', 'mobile', 'mobile number', 'contact number', 'telephone', 'tel'],
  'github-url': ['github', 'git hub', 'github url', 'git hub url', 'github profile', 'git hub profile', 'github link', 'git hub link'],
  'github-username': ['github username', 'git hub username', 'github handle', 'git hub handle'],
  college: ['college', 'college name', 'university', 'university name', 'institution'],
} as const;

export type CanonicalKey = keyof typeof synonyms;
const keys = new Map<string, CanonicalKey>(Object.entries(synonyms).flatMap(([key, labels]) =>
  labels.map(label => [label, key as CanonicalKey] as const)));

export function canonicalKey(label: string): CanonicalKey | undefined {
  return keys.get(normalizeLabel(label));
}

export const autocompleteKeys: ReadonlyMap<string, CanonicalKey> = new Map([
  ['name', 'full-name'], ['given-name', 'given-name'], ['family-name', 'family-name'],
  ['email', 'email'], ['tel', 'phone'],
]);

export function isSensitive(value: string): boolean {
  const compact = normalizeLabel(value).replaceAll(' ', '');
  return /password|passwd|passcode|passphrase|^(pwd|pin)$|pinnumber|securitypin|cardpin|otp|onetime|verificationcode|securitycode|recoverycode|2facode|mfacode|creditcard|debitcard|cardnumber|cardholder|cardname|nameoncard|cardexpiry|cardexpiration|ccnumber|ccexp|ccname|cctype|ccgivenname|ccfamilyname|ccadditionalname|cccsc|cvv|cvc|iban|bankaccount|routingnumber|payment|socialsecurity|^ssn$|apikey|secretkey/.test(compact);
}

export function isQualified(label: string): boolean {
  return /\b(fathers?|mothers?|parents?|guardian|spouse|company|employer|business|work|emergency|referrals?|referee|references?|alternate|secondary)\b/.test(label);
}

const githubRoutes = new Set([
  'about', 'apps', 'collections', 'contact', 'enterprise', 'events', 'explore', 'features', 'issues',
  'join', 'login', 'marketplace', 'new', 'notifications', 'orgs', 'organizations', 'pricing',
  'pulls', 'search', 'security', 'settings', 'signup', 'sponsors', 'topics', 'trending', 'users',
]);

export function githubUsername(value: string): string | undefined {
  const url = URL.parse(value);
  if (!url || url.origin !== 'https://github.com' || url.username || url.password) return;
  const username = /^\/([a-z\d]+(?:-[a-z\d]+)*)\/?$/i.exec(url.pathname)?.[1];
  if (username && username.length <= 39 && !githubRoutes.has(username.toLowerCase())) return username;
}
