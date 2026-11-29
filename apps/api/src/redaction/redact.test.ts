import { inspect } from 'node:util';
import { CHAT_MESSAGE_MAX } from '@hush/shared';
import { describe, expect, it, vi } from 'vitest';
import { redact } from './redact.js';

describe('redact contract', () => {
  it('returns empty text, empty mapping and zero counts for an empty string', () => {
    const r = redact('');
    expect(r.text).toBe('');
    expect(r.mapping.size).toBe(0);
    expect(Object.values(r.counts)).toEqual([0, 0, 0, 0, 0]);
  });

  it('returns text without PII unchanged', () => {
    expect(redact('How long does minoxidil take to work?').text).toBe(
      'How long does minoxidil take to work?',
    );
  });

  it('always has all five count keys', () => {
    expect(Object.keys(redact('hello').counts).sort()).toEqual([
      'DOB',
      'EMAIL',
      'NAME',
      'NRIC',
      'PHONE',
    ]);
  });

  it('serialises the mapping to {} so logging a result cannot leak values', () => {
    const r = redact('email me at jane@example.com');
    expect(r.mapping.size).toBe(1);
    expect(JSON.stringify(r.mapping)).toBe('{}');
  });

  it('leaves placeholder-like input without PII alone without throwing', () => {
    const r = redact('what is [EMAIL_1]?');
    expect(r.text).toBe('what is [EMAIL_1]?');
    expect(r.mapping.size).toBe(0);
  });
});

describe('redact EMAIL', () => {
  it('replaces an email with [EMAIL_1] and maps it to the original', () => {
    const r = redact('email me at Jane.Doe+x@example.com');
    expect(r.text).toBe('email me at [EMAIL_1]');
    expect(r.mapping.get('[EMAIL_1]')).toBe('Jane.Doe+x@example.com');
    expect(r.counts.EMAIL).toBe(1);
  });

  it('reuses the placeholder for the same address in a different case', () => {
    const r = redact('jane@example.com or JANE@Example.com');
    expect(r.text).toBe('[EMAIL_1] or [EMAIL_1]');
    expect(r.mapping.get('[EMAIL_1]')).toBe('jane@example.com');
    expect(r.counts.EMAIL).toBe(1);
  });

  it('numbers a second distinct address [EMAIL_2]', () => {
    const r = redact('a@example.com then b@example.org');
    expect(r.text).toBe('[EMAIL_1] then [EMAIL_2]');
    expect(r.counts.EMAIL).toBe(2);
  });
});

describe('redact NRIC', () => {
  it('redacts a valid strict NRIC', () => {
    const r = redact('my id is S1234567D ok');
    expect(r.text).toBe('my id is [NRIC_1] ok');
    expect(r.mapping.get('[NRIC_1]')).toBe('S1234567D');
  });

  it('redacts a strict NRIC with a bad checksum (fail closed)', () => {
    expect(redact('S1234567A').text).toBe('[NRIC_1]');
  });

  it('redacts a strict NRIC embedded in a longer alphanumeric run', () => {
    expect(redact('xS1234567D').text).toBe('x[NRIC_1]');
    expect(redact('S1234567Dx').text).toBe('[NRIC_1]x');
  });

  it('redacts valid loose shapes', () => {
    expect(redact('s1234567d').text).toBe('[NRIC_1]');
    expect(redact('S 1234567 D').text).toBe('[NRIC_1]');
    expect(redact('S1234567-D').text).toBe('[NRIC_1]');
    expect(redact('s-1234567 d').text).toBe('[NRIC_1]');
  });

  it('leaves loose shapes with a bad checksum alone', () => {
    expect(redact('s1234567a').text).toBe('s1234567a');
    expect(redact('S 1234567 A').text).toBe('S 1234567 A');
  });

  it('reuses one placeholder for the same NRIC in different shapes', () => {
    const r = redact('S1234567D and s1234567d and S 1234567 D');
    expect(r.text).toBe('[NRIC_1] and [NRIC_1] and [NRIC_1]');
    expect(r.counts.NRIC).toBe(1);
  });

  it('numbers distinct NRICs in order', () => {
    expect(redact('S1234567D T1234567J').text).toBe('[NRIC_1] [NRIC_2]');
  });
});

describe('redact PHONE', () => {
  it.each([
    ['91234567', '[PHONE_1]'],
    ['9123 4567', '[PHONE_1]'],
    ['call 6123-4567 now', 'call [PHONE_1] now'],
    ['+65 6123-4567', '[PHONE_1]'],
    ['(+65) 81234567', '[PHONE_1]'],
    ['+65-91234567', '[PHONE_1]'],
    ['+44 20 7946 0958', '[PHONE_1]'],
    ['+1 (415) 555-0132', '[PHONE_1]'],
  ])('redacts %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it('maps the placeholder to the original', () => {
    expect(redact('+65 9123 4567').mapping.get('[PHONE_1]')).toBe('+65 9123 4567');
  });

  it('shares a placeholder between +65 9123 4567 and 91234567', () => {
    const r = redact('+65 9123 4567 or 91234567');
    expect(r.text).toBe('[PHONE_1] or [PHONE_1]');
    expect(r.counts.PHONE).toBe(1);
  });

  it('numbers distinct phones in order', () => {
    expect(redact('91234567 then 81234567').text).toBe('[PHONE_1] then [PHONE_2]');
  });

  it.each([
    'take 2.5 mg twice',
    '12345678',
    'since 2019',
    'it costs $1200',
    '1234567',
    '9123456',
    '912345678',
    '5 mg 9123',
    'order 44 20 7946 0958',
  ])('leaves %s alone', (input) => {
    expect(redact(input).text).toBe(input);
  });

  it('does not treat email digits as a phone', () => {
    const r = redact('mail 91234567@example.com');
    expect(r.text).toBe('mail [EMAIL_1]');
    expect(r.counts.PHONE).toBe(0);
  });
});

describe('redact DOB', () => {
  it.each([
    ['born on 03/03/1990', 'born on [DOB_1]'],
    ['DOB: 3-3-90', 'DOB: [DOB_1]'],
    ['D.O.B. 1990-03-03', 'D.O.B. [DOB_1]'],
    ['my date of birth is 3 March 1990', 'my date of birth is [DOB_1]'],
    ['my birthday is on 3rd Mar 1990', 'my birthday is on [DOB_1]'],
    ['birth date: March 3, 1990', 'birth date: [DOB_1]'],
    ['Born March 1990', 'Born [DOB_1]'],
    ['born in 1990', 'born in [DOB_1]'],
    ['dob 12.05.1985.', 'dob [DOB_1].'],
  ])('redacts the date but keeps the cue in %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it('maps the placeholder to the original date and counts it', () => {
    const r = redact('born on 03/03/1990');
    expect(r.mapping.get('[DOB_1]')).toBe('03/03/1990');
    expect(r.counts.DOB).toBe(1);
  });

  it('reuses the placeholder for the same date text', () => {
    const r = redact('DOB 03/03/1990, born 03/03/1990');
    expect(r.text).toBe('DOB [DOB_1], born [DOB_1]');
    expect(r.counts.DOB).toBe(1);
  });

  it('is not mangled by PHONE running first', () => {
    expect(redact('DOB 1990-03-03 call 91234567').text).toBe('DOB [DOB_1] call [PHONE_1]');
    expect(redact('born 03/03/1990').counts.PHONE).toBe(0);
  });

  it.each([
    'I started finasteride on 3 March 2024',
    'since 01/06/2025',
    "I'm 34 years old",
    'born 2 weeks ago',
    'born with a cleft lip',
    'my birthday is soon',
    '12/03/1990 is my birthday',
    'born. Then 03/03/1990',
    'born a b c d 1990',
  ])('leaves %s alone', (input) => {
    expect(redact(input).text).toBe(input);
  });
});

describe('redact NAME', () => {
  it.each([
    ['my name is tan wei ming', 'my name is [NAME_1]'],
    ['My name is Aisha and I have a question', 'My name is [NAME_1] and I have a question'],
    ['Name: Siew-Ling Tan', 'Name: [NAME_1]'],
    ['call me jose', 'call me [NAME_1]'],
    ['Dr. Sarah Lim said hi', 'Dr. [NAME_1] said hi'],
    ['Dr Sarah', 'Dr [NAME_1]'],
    ['Mdm Tan', 'Mdm [NAME_1]'],
    ["I'm Aisha", "I'm [NAME_1]"],
    ['I am Aisha Rahman, 40', 'I am [NAME_1], 40'],
    ['this is Priya', 'this is [NAME_1]'],
    ["my name is Ahmad bin Ali and I'm worried", "my name is [NAME_1] and I'm worried"],
    ['I am Ravi s/o Kumar', 'I am [NAME_1]'],
    ['I am Nur binte Abdullah', 'I am [NAME_1]'],
    ['my name is Seán O’Brien', 'my name is [NAME_1]'],
    ["I'm O'Brien", "I'm [NAME_1]"],
    ['call me José', 'call me [NAME_1]'],
    ['Dr. Zoë Müller', 'Dr. [NAME_1]'],
  ])('redacts the name in %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it('maps the placeholder to the original name and counts it', () => {
    const r = redact('my name is Ahmad bin Ali');
    expect(r.mapping.get('[NAME_1]')).toBe('Ahmad bin Ali');
    expect(r.counts.NAME).toBe(1);
  });

  it('reuses the placeholder for the same name ignoring case and spacing', () => {
    const r = redact('my name is Tan Wei. my name is tan wei? Dr Tan  Wei');
    expect(r.text).toBe('my name is [NAME_1]. my name is [NAME_1]? Dr [NAME_1]');
    expect(r.counts.NAME).toBe(1);
  });

  it('numbers different names in order', () => {
    expect(redact('I am Aisha. Dr Lim').text).toBe('I am [NAME_1]. Dr [NAME_2]');
  });

  it.each([
    "I'm worried",
    "I'm Worried",
    "I'm Not sure",
    'I am Allergic to penicillin',
    "I'm Pregnant",
    'this is Sorry',
    'I am a Singaporean',
    "I'm taking minoxidil",
    'dr smith said', // lowercase after honorific: documented miss
    'Tell Sarah I am unwell', // no cue: documented miss
    'my name is',
    'my name is and',
    'my name is [EMAIL_1]',
    "I'm [PHONE_1]",
    'Dr [NAME_1]',
    'Dr.',
    'Drink Water daily',
  ])('leaves %s alone', (input) => {
    expect(redact(input).text).toBe(input);
  });

  it('does not eat or match inside existing placeholders', () => {
    expect(redact('my name is Tan, email a@example.com, Dr [DOB_1]').text).toBe(
      'my name is [NAME_1], email [EMAIL_1], Dr [DOB_1]',
    );
  });

  it('accepts the documented false hit on a capitalised non-name', () => {
    expect(redact("I'm Fine").text).toBe("I'm [NAME_1]");
  });
});

describe('redact NAME whitespace between words', () => {
  it('redacts the surname after a double space', () => {
    const r = redact('my name is John  Tan');
    expect(r.text).toBe('my name is [NAME_1]');
    expect(r.mapping.get('[NAME_1]')).toBe('John  Tan');
  });

  it('redacts the surname after a tab', () => {
    expect(redact('Dr. John\tTan here').text).toBe('Dr. [NAME_1] here');
  });

  it('does not join name words across a newline', () => {
    expect(redact('my name is John\nTan').text).toBe('my name is [NAME_1]\nTan');
  });
});

describe('redact review regressions', () => {
  it('redacts up to four name words', () => {
    expect(redact('my name is Jason Tan Wei Ming').text).toBe('my name is [NAME_1]');
    expect(redact('I am Jason Tan Wei Ming').text).toBe('I am [NAME_1]');
  });

  it('documented trade-off: a 4+4 digit pair starting 3/6/8/9 is treated as a phone', () => {
    expect(redact('Vitamin D 3000-4000 IU').text).toBe('Vitamin D [PHONE_1] IU');
    expect(redact('walk 8000 9000 steps').text).toBe('walk [PHONE_1] steps');
  });

  it.each([
    ["I'm Worried I'm Aisha Tan", "I'm Worried I'm [NAME_1]"],
    ['I am Sorry I am Aisha', 'I am Sorry I am [NAME_1]'],
    ['call me and my name is Tan', 'call me and my name is [NAME_1]'],
    ['Name: my name is Tan Wei', 'Name: my name is [NAME_1]'],
  ])('a rejected name run does not swallow the next cue: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it('does not collide with a placeholder typed by the user', () => {
    const r = redact('[EMAIL_1] and jane@example.com');
    expect(r.text).toBe('[EMAIL_1] and [EMAIL_2]');
    expect([...r.mapping.keys()]).toEqual(['[EMAIL_2]']);
    expect(r.counts.EMAIL).toBe(1);
  });

  it('skips typed placeholders when numbering several values', () => {
    const r = redact('[NAME_1] [NAME_3] my name is Tan, Dr Lim');
    expect(r.text).toBe('[NAME_1] [NAME_3] my name is [NAME_2], Dr [NAME_4]');
    expect(r.counts.NAME).toBe(2);
  });

  it.each([
    ['my name is: Tan Wei', 'my name is: [NAME_1]'],
    ['Name : Tan', 'Name : [NAME_1]'],
    ['name:Tan', 'name:[NAME_1]'],
    ["my name's Tan Wei", "my name's [NAME_1]"],
    ['my name’s Tan Wei', 'my name’s [NAME_1]'],
  ])('strong cue with punctuation: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['I am Ravi S/O Kumar', 'I am [NAME_1]'],
    ['I am Nur BINTI Abdullah', 'I am [NAME_1]'],
    ['I am Ahmad Bin Ali', 'I am [NAME_1]'],
    ['my name is Ravi S/O and', 'my name is [NAME_1] S/O and'],
  ])('uppercase connectors: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['date of birth: 1990/03/03', 'date of birth: [DOB_1]'],
    ['born 1990-3-3', 'born [DOB_1]'],
    ['born 3rd of March 1990', 'born [DOB_1]'],
    ['DOB=03/03/1990', 'DOB=[DOB_1]'],
  ])('DOB variants: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it('joins name words with a non-breaking space', () => {
    expect(redact('my name is John\u00a0Tan').text).toBe('my name is [NAME_1]');
    expect(redact('my name is\u00a0John\u00a0Tan').text).toBe('my name is\u00a0[NAME_1]');
    expect(redact('Dr. John\u00a0Tan').text).toBe('Dr. [NAME_1]');
  });

  it('never redacts only the head of an over-long name word', () => {
    expect(redact('my name is ' + 'a'.repeat(40)).text).toBe('my name is [NAME_1]');
    expect(redact("I'm A" + 'b'.repeat(40)).text).toBe("I'm [NAME_1]");
    expect(redact('Dr ' + 'Abc-'.repeat(6) + 'def').text).toBe('Dr [NAME_1]');
  });

  it.each([
    ['+1 415.555.0132', '[PHONE_1]'],
    ['9123 - 4567', '[PHONE_1]'],
  ])('phone separators: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    'call me back tomorrow',
    'call me later',
    'call me when ready',
    'call me if needed',
    "I'm Chinese",
    "I'm Malay",
    "I'm Indian",
    "I'm Eurasian",
    "I'm Muslim",
  ])('leaves %s alone', (input) => {
    expect(redact(input).text).toBe(input);
  });
});

describe('redact ship-check regressions', () => {
  const secret = 'jane@example.com';
  const leaks = (value: string) => expect(value).not.toContain(secret);

  it('does not print originals through util.inspect, String or JSON', () => {
    const r = redact(`mail ${secret}`);
    leaks(inspect(r));
    leaks(inspect(r, { depth: 5 }));
    leaks(inspect(r.mapping));
    leaks(String(r.mapping));
    leaks(JSON.stringify(r));
    expect(r.mapping.get('[EMAIL_1]')).toBe(secret);
  });

  it.each([
    ['Dr Tan Dr Lim Wei Ming', 'Dr [NAME_1]'],
    ["I'm Sarah Mrs Lim Wei Ling here", "I'm [NAME_1] here"],
    ['my name is Ali Bakar Mr Lim Wei Tan', 'my name is [NAME_1]'],
  ])('merges overlapping name matches: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['name: Tan Ah Kow s/o Tan Ah Beng', 'name: [NAME_1]'],
    ['I am Tan Ah Kow s/o Tan Ah Beng', 'I am [NAME_1]'],
    ["I'm D/O Kumar", "I'm [NAME_1]"],
    ['Dr Ravi D/O', 'Dr [NAME_1] D/O'],
    ['my name is Ravi S/O', 'my name is [NAME_1] S/O'],
  ])('connectors do not count toward the word cap: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['my name is S. Kumar', 'my name is [NAME_1]'],
    ['Dr. J. Tan', 'Dr. [NAME_1]'],
    ['my name is A Rahman', 'my name is [NAME_1]'],
  ])('initials stay inside the name: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['Dr S.K. Tan', 'Dr [NAME_1]'],
    ['Dr. S.K. Tan Wei', 'Dr. [NAME_1]'],
    ["I'm A.B. Kumar", "I'm [NAME_1]"],
    ['name: R.K. Ravi s/o Kumar', 'name: [NAME_1]'],
    ['my name is s.k. tan', 'my name is [NAME_1]'],
  ])('dotted initials without spaces stay inside the name: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['+65\u00a09123\u00a04567', '[PHONE_1]'],
    ['+44\u00a020\u00a07946\u00a00958', '[PHONE_1]'],
    ['9123\u20134567', '[PHONE_1]'],
  ])('phone with non-breaking space or en dash: %j', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it('handles decomposed and zero-width characters in names', () => {
    expect(redact('my name is Nguye\u0302\u0303n Va\u0306n An').text).toBe('my name is [NAME_1]');
    expect(redact('my name is Tan\u200bWei Ming').text).toBe('my name is [NAME_1]');
  });

  it.each([
    ['call me at 9123 4567', 'call me at [PHONE_1]'],
    ['call me Wei at 8123-4567', 'call me [NAME_1] at [PHONE_1]'],
    ["my name is Aisha I'm worried", "my name is [NAME_1] I'm worried"],
    ['my name is So Yeon Park', 'my name is [NAME_1]'],
    ['call me tomorrow', 'call me tomorrow'],
    ['call me now', 'call me now'],
    ['call me on Monday', 'call me on Monday'],
  ])('stopwords after strong cues: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['Name:\nTan Wei Ming', 'Name:\n[NAME_1]'],
    ['my date of birth\n03/03/1990', 'my date of birth\n[DOB_1]'],
  ])('allows one newline after a cue: %j', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it('never calls console while redacting', () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => undefined),
    );
    for (const { input } of MIXED) redact(input);
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});

interface MixedCase {
  input: string;
  expected: string;
  /** Hand-written PII literals that must not survive in `text` (not derived from the mapping). */
  pii: string[];
}

const MIXED: MixedCase[] = [
  {
    input:
      'Hi, my name is Aisha binti Rahman. Email aisha.r@example.com or call +65 9123 4567. NRIC S1234567D, born 3 March 1990.',
    expected:
      'Hi, my name is [NAME_1]. Email [EMAIL_1] or call [PHONE_1]. NRIC [NRIC_1], born [DOB_1].',
    pii: ['Aisha', 'Rahman', 'aisha.r@example.com', '9123 4567', 'S1234567D', '3 March 1990'],
  },
  {
    input:
      'Dr. Lee Wei Ming said call me Wei at 8123-4567; my DOB: 1985-07-21, mail wei@clinic.sg, ID T0312345A',
    expected:
      'Dr. [NAME_1] said call me [NAME_2] at [PHONE_1]; my DOB: [DOB_1], mail [EMAIL_1], ID [NRIC_1]',
    pii: ['Lee', 'Ming', 'Wei', '8123-4567', '1985-07-21', 'wei@clinic.sg', 'T0312345A'],
  },
  {
    input: "I'm Priya  Nair, phone +44 20 7946 0958, birthday is on 12/05/1992, priya@mail.com",
    expected: "I'm [NAME_1], phone [PHONE_1], birthday is on [DOB_1], [EMAIL_1]",
    pii: ['Priya', 'Nair', '+44 20 7946 0958', '12/05/1992', 'priya@mail.com'],
  },
  {
    input: 'name: Tan Ah Kow s/o Tan Ah Beng\nemail: ahkow@example.org\nmobile (+65) 6123 4567',
    expected: 'name: [NAME_1]\nemail: [EMAIL_1]\nmobile [PHONE_1]',
    pii: ['Tan', 'Kow', 'Beng', 'ahkow@example.org', '6123 4567'],
  },
  {
    input: '[EMAIL_1] and jane@example.com, my name is Tan Wei, call [PHONE_1] or 9123 4567',
    expected: '[EMAIL_1] and [EMAIL_2], my name is [NAME_1], call [PHONE_1] or [PHONE_2]',
    pii: ['jane@example.com', 'Tan Wei', '9123 4567'],
  },
  {
    input:
      'NRIC S1234567D or s 1234567 d. Mail jane@example.com or JANE@Example.com. Phone 9123 4567 or +65 91234567.',
    expected:
      'NRIC [NRIC_1] or [NRIC_1]. Mail [EMAIL_1] or [EMAIL_1]. Phone [PHONE_1] or [PHONE_1].',
    pii: [
      'S1234567D',
      's 1234567 d',
      '1234567',
      'jane@example.com',
      'JANE@Example.com',
      '9123 4567',
      '91234567',
    ],
  },
];

describe('redact privacy guarantee', () => {
  it.each(MIXED)('produces the exact text and keeps every PII literal out: $input', (c) => {
    const r = redact(c.input);
    expect(r.text).toBe(c.expected);
    expect(r.mapping.size).toBeGreaterThan(0);
    for (const literal of c.pii) {
      expect(r.text).not.toContain(literal);
      expect(JSON.stringify(r)).not.toContain(literal);
    }
  });

  it.each(MIXED)('maps placeholders one to one and counts distinct values: $input', (c) => {
    const r = redact(c.input);
    const tokens = r.text.match(/\[(?:EMAIL|PHONE|NRIC|DOB|NAME)_\d+\]/g) ?? [];
    for (const t of tokens) expect(r.mapping.has(t) || c.input.includes(t)).toBe(true);
    for (const key of r.mapping.keys()) {
      expect(r.text).toContain(key);
      expect(c.input).not.toContain(key);
    }
    expect(Object.values(r.counts).reduce((a, b) => a + b, 0)).toBe(r.mapping.size);
  });

  it('covers all five categories in one message', () => {
    const r = redact(MIXED[0]?.input ?? '');
    expect(r.counts).toEqual({ EMAIL: 1, PHONE: 1, NRIC: 1, DOB: 1, NAME: 1 });
  });
});

describe('redact mixed realistic message', () => {
  it('redacts every category once, without one value triggering another detector', () => {
    const r = redact(MIXED[0]?.input ?? '');
    expect(r.text).toBe(
      'Hi, my name is [NAME_1]. Email [EMAIL_1] or call [PHONE_1]. NRIC [NRIC_1], born [DOB_1].',
    );
  });

  it('keeps a name-like email local part out of NAME', () => {
    const r = redact('my name is Sam Lim, sam.lim@example.com');
    expect(r.text).toBe('my name is [NAME_1], [EMAIL_1]');
    expect(r.counts.NAME).toBe(1);
  });
});

describe('redact ReDoS timing', () => {
  const BOUND_MS = 250; // generous: linear inputs take well under 10 ms
  const fill = (unit: string) => unit.repeat(Math.ceil(CHAT_MESSAGE_MAX / unit.length));
  const hostile: Record<string, string> = {
    'plain letters': 'a'.repeat(CHAT_MESSAGE_MAX),
    'long digit run': '9'.repeat(CHAT_MESSAGE_MAX),
    'digits with spaces': fill('9 '),
    'many plus signs': '+'.repeat(CHAT_MESSAGE_MAX),
    'plus and digits': fill('+1 '),
    'many at signs': '@'.repeat(CHAT_MESSAGE_MAX),
    'at and dots': 'a@'.repeat(CHAT_MESSAGE_MAX / 4) + '.'.repeat(CHAT_MESSAGE_MAX / 2),
    'long email local part': 'a.'.repeat(CHAT_MESSAGE_MAX / 2) + '@',
    'repeated cue words': fill('my name is '),
    'repeated born cue': fill('born '),
    'long capitalised run': 'my name is ' + fill('Abcdefgh '),
    'honorific capitalised run': 'Dr ' + fill('Aa '),
    'initials run': 'my name is ' + fill('A. '),
    'dotted initials run': 'my name is ' + fill('S.K.') + ' Tan',
    'connector run': 'my name is ' + fill('Ab s/o '),
    'non-breaking spaces': 'my name is' + fill('Ab\u00a0'),
    'combining marks': 'my name is A' + '\u0301'.repeat(CHAT_MESSAGE_MAX),
    'many spaces': 'my name is' + ' '.repeat(CHAT_MESSAGE_MAX),
    'many tabs': 'born' + '\t'.repeat(CHAT_MESSAGE_MAX) + 'x',
    'newlines after cues': fill('name:\n'),
    'NRIC-like run': fill('S1234567 '),
  };
  it.each(Object.entries(hostile))('stays fast on %s', (_label, input) => {
    const start = performance.now();
    redact(input);
    expect(performance.now() - start).toBeLessThan(BOUND_MS);
  });
});
