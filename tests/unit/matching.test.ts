import { describe, expect, it } from 'vitest';
import { matchField, type FieldMetadata } from '../../src/domain/matching/match';
import type { SavedField } from '../../src/domain/profile/profile';

function saved(label: string, value: string, kind: SavedField['kind'] = 'text', aliases: string[] = []): SavedField {
  return { id: label, label, value, kind, aliases, updatedAt: '2026-11-30T00:00:00Z' };
}

const fullName = saved('Full name', 'Chandrashekhar Yadav');
const givenName = saved('Given name', 'Chandrashekhar');
const familyName = saved('Family name', 'Yadav');
const email = saved('Email', 'person@example.com', 'email');
const phone = saved('Phone', '+91 12345 67890', 'tel');
const github = saved('GitHub URL', 'https://github.com/example-user', 'url');
const bio = saved('Bio', 'Synthetic answer', 'textarea', ['Short introduction']);
const fields = [fullName, givenName, familyName, email, phone, github, bio];

describe('smart information engine', () => {
  it.each(['Name', 'FULL NAME', 'full_name', 'fullName', 'Your Name'])('03-01 matches %s to the full name', label => {
    expect(matchField({ label }, fields)).toMatchObject({ status: 'match', value: fullName.value });
  });

  it.each([
    ['First Name', givenName], ['Given Name', givenName], ['fname', givenName],
    ['Surname', familyName], ['Family Name', familyName],
  ] as const)('03-02 matches %s to a confirmed name part', (label, expected) => {
    expect(matchField({ label }, fields)).toMatchObject({ status: 'match', value: expected.value });
  });

  it('03-03 never invents a surname and keeps uncertain name parts out of matches', () => {
    const single = saved('Full name', 'Madonna');
    const multi = saved('Full name', 'María del Mar Rivera');
    expect(matchField({ label: 'Surname' }, [single])).toEqual({ status: 'skip', reason: 'missing' });
    expect(matchField({ label: 'Given Name' }, [single])).toMatchObject({ status: 'review', suggestedValue: 'Madonna' });
    expect(matchField({ label: 'Surname' }, [multi])).toMatchObject({ status: 'review', suggestedValue: 'Rivera' });
    const override = saved('Family name', 'del Mar Rivera');
    expect(matchField({ label: 'Surname' }, [multi, override])).toMatchObject({ status: 'match', value: override.value });
  });

  it.each([
    ['Mobile', phone], ['Contact Number', phone], ['Telephone', phone],
    ['Email ID', email], ['E-mail', email],
  ] as const)('03-04 matches %s to a compatible value', (label, expected) => {
    expect(matchField({ label, type: expected.kind }, fields)).toMatchObject({ status: 'match', value: expected.value });
  });

  it('03-05 distinguishes GitHub URLs, usernames, and custom aliases', () => {
    expect(matchField({ label: 'GitHub profile', type: 'url' }, fields)).toMatchObject({ status: 'match', value: github.value });
    expect(matchField({ label: 'GitHub username' }, fields)).toMatchObject({ status: 'match', reason: 'github-profile', value: 'example-user' });
    const override = saved('GitHub username', 'custom-user');
    expect(matchField({ label: 'GitHub username' }, [...fields, override])).toMatchObject({ status: 'match', value: override.value });
    expect(matchField({ label: 'Short introduction', type: 'textarea' }, fields)).toMatchObject({ status: 'match', reason: 'exact', value: bio.value });
    for (const value of ['https://github.com/settings', 'https://github.com/example-user/repo', 'https://github.com.evil.example/example-user']) {
      expect(matchField({ label: 'GitHub username' }, [saved('GitHub URL', value, 'url')])).toMatchObject({ status: 'skip' });
    }
  });

  it.each(["Father's Name", 'Company Name', 'Emergency Contact Number', 'Referral Email'])(
    '03-06 only matches %s when saved directly for that purpose', label => {
      expect(matchField({ label }, fields)).toMatchObject({ status: 'skip' });
      expect(matchField({ label }, [saved('Full name', fullName.value, 'text', [label])])).toMatchObject({ status: 'skip' });
      expect(matchField({ label }, [...fields, saved(label, 'Distinct value')])).toMatchObject({ status: 'match', value: 'Distinct value' });
    },
  );

  it.each<FieldMetadata>([
    { name: 'accountPassword' }, { placeholder: 'One-time verification code' },
    { autocomplete: 'section-checkout cc-number' }, { id: 'cardHolder' }, { hidden: true }, { type: 'password' },
  ])('03-07 rejects sensitive or hidden metadata %j even with a matching label', metadata => {
    expect(matchField({ label: 'Name', type: 'text', ...metadata }, fields)).toEqual({ status: 'skip', reason: 'sensitive' });
  });

  it('03-08 skips conflicting signals, type mismatches, ambiguous aliases and unrelated questions', () => {
    expect(matchField({ autocomplete: 'section-profile email', label: 'E-mail', type: 'email' }, fields)).toMatchObject({ status: 'match', reason: 'autocomplete' });
    expect(matchField({ autocomplete: 'email', label: 'Phone' }, fields)).toEqual({ status: 'skip', reason: 'conflict' });
    expect(matchField({ autocomplete: 'email', name: 'referralEmail' }, fields)).toEqual({ status: 'skip', reason: 'conflict' });
    expect(matchField({ autocomplete: 'section-referral email' }, fields)).toEqual({ status: 'skip', reason: 'conflict' });
    expect(matchField({ label: 'Email', type: 'tel' }, fields)).toEqual({ status: 'skip', reason: 'incompatible' });
    expect(matchField({ label: 'Short introduction' }, [...fields, saved('About me', 'Other', 'text', ['short_introduction'])])).toEqual({ status: 'skip', reason: 'ambiguous' });
    expect(matchField({ label: 'Why would you like to join?' }, fields)).toEqual({ status: 'skip', reason: 'missing' });
  });

  it('03-09 handles empty inputs and resolves common punctuation variations', () => {
    expect(matchField({ label: '   ' }, fields)).toEqual({ status: 'skip', reason: 'missing' });
    expect(matchField({ label: 'Name' }, [])).toEqual({ status: 'skip', reason: 'missing' });
    expect(matchField({ label: ' Name! ' }, [saved('Name', ' ')])).toEqual({ status: 'skip', reason: 'missing' });
    expect(matchField({ label: '  FULL—NAME!  ' }, fields)).toMatchObject({ status: 'match', value: fullName.value });
  });
});
