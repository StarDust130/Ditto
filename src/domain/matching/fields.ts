import { normalizeLabel } from '../profile/normalize';

const synonyms = {
  'full-name': ['name', 'full name', 'your name', 'applicant name', 'complete name', 'candidate name', 'legal full name'],
  'given-name': ['first name', 'given name', 'fname', 'forename', 'f name', 'first name s'],
  'family-name': ['last name', 'family name', 'surname', 'lname', 'l name'],
  email: ['email', 'e mail', 'email id', 'email address', 'contact email', 'personal email', 'email addr', 'emailaddress', 'emailid', 'mail address'],
  phone: ['phone', 'phone number', 'mobile', 'mobile number', 'contact number', 'telephone', 'tel', 'cell', 'cell phone', 'cellphone', 'cell number', 'cell phone number', 'mobile no', 'mobile num', 'mobile no number', 'phone no', 'phone num', 'contact no', 'contact num', 'telephone number', 'tel no', 'tel number', 'mob', 'mob no'],
  'github-url': ['github', 'git hub', 'github url', 'git hub url', 'github profile', 'git hub profile', 'github link', 'git hub link', 'github account', 'git hub account', 'gh profile', 'gh url'],
  'portfolio-url': ['portfolio', 'portfolio url', 'portfolio link', 'portfolio website', 'personal website', 'personal site', 'website', 'website url', 'personal url', 'portfolio site', 'portfolio profile', 'personal web page'],
  'linkedin-url': ['linkedin', 'linked in', 'linkedin url', 'linked in url', 'linkedin profile', 'linkedin link', 'linked in profile', 'linked in link', 'linkedin account'],
  'github-username': ['github username', 'git hub username', 'github handle', 'git hub handle'],
  college: ['college', 'college name', 'university', 'university name', 'institution', 'school', 'school name', 'university college', 'college university'],
  degree: ['degree', 'degree name', 'qualification', 'educational qualification', 'highest qualification'],
  major: ['major', 'field of study', 'specialization', 'specialisation', 'course of study'],
  'graduation-year': ['graduation year', 'year of graduation', 'passing year', 'year of passing', 'grad year'],
  city: ['city', 'town', 'town city', 'city town'],
  region: ['state', 'province', 'state province', 'region'],
  country: ['country', 'country name'],
  'postal-code': ['postal code', 'postcode', 'post code', 'zip', 'zip code', 'zip postal code'],
  address: ['address', 'full address', 'mailing address', 'street address'],
  'address-line1': ['address line 1', 'address line one', 'street address line 1'],
  'address-line2': ['address line 2', 'address line two', 'apartment suite', 'apt suite'],
  bio: ['bio', 'biography', 'about me', 'short bio', 'short biography', 'personal introduction', 'short introduction'],
  'resume-url': ['resume', 'resume url', 'resume link', 'cv', 'cv url', 'cv link', 'curriculum vitae'],
  'twitter-url': ['twitter', 'twitter url', 'twitter profile', 'x profile', 'x twitter profile'],
} as const;

export type CanonicalKey = keyof typeof synonyms;
const keys = new Map<string, CanonicalKey>(Object.entries(synonyms).flatMap(([key, labels]) =>
  labels.map(label => [normalizeFieldLabel(label), key as CanonicalKey] as const)));

export function normalizeFieldLabel(label: string) {
  const undecorated = label.replace(/[([（]\s*(?:optional|required|not required|if applicable)\s*[)\]）]/giu, '')
    .replace(/\s+(?:optional|required)\s*[:*]*\s*$/iu, '')
    .replace(/^\s*(?:please\s+)?(?:enter|provide|share|type|add|fill in)\s+(?:(?:your|the|a|an)\s+)?/iu, '')
    .replace(/^\s*what(?:['’]s|\s+is|\s+are)\s+(?:your|the)\s+/iu, '')
    .replace(/^\s*your\s+/iu, '');
  return normalizeLabel(undecorated);
}

export function canonicalKey(label: string): CanonicalKey | undefined {
  return keys.get(normalizeFieldLabel(label));
}

export const autocompleteKeys: ReadonlyMap<string, CanonicalKey> = new Map([
  ['name', 'full-name'], ['given-name', 'given-name'], ['family-name', 'family-name'],
  ['email', 'email'], ['tel', 'phone'],
  ['country-name', 'country'], ['address-level1', 'region'], ['address-level2', 'city'],
  ['postal-code', 'postal-code'], ['street-address', 'address'],
  ['address-line1', 'address-line1'], ['address-line2', 'address-line2'],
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
