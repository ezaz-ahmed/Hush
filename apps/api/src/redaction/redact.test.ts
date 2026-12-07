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

  it.each([
    ['subdomain', 'mail a@mail.example.com now', 'mail [EMAIL_1] now'],
    ['deep subdomain', 'a@x.y.example.co.uk', '[EMAIL_1]'],
    ['uppercase TLD', 'JANE@EXAMPLE.COM', '[EMAIL_1]'],
    ['underscore in local part', 'first_last@example.com', '[EMAIL_1]'],
    ['percent in local part', 'a%b@example.com', '[EMAIL_1]'],
    ['hyphen in local part', 'a-b@example.com', '[EMAIL_1]'],
    ['digits in local part', 'jane99@example.com', '[EMAIL_1]'],
    ['angle brackets', 'from <jane@example.com>', 'from <[EMAIL_1]>'],
    ['parentheses', 'mail (jane@example.com) please', 'mail ([EMAIL_1]) please'],
    ['double quotes', 'mail "jane@example.com"', 'mail "[EMAIL_1]"'],
    ['single quotes', "mail 'jane@example.com'", "mail '[EMAIL_1]'"],
    ['trailing full stop', 'mail jane@example.com.', 'mail [EMAIL_1].'],
    ['trailing comma', 'mail jane@example.com, thanks', 'mail [EMAIL_1], thanks'],
    ['two emails touching a comma', 'a@example.com,b@example.org', '[EMAIL_1],[EMAIL_2]'],
    ['two emails touching a semicolon', 'a@example.com;b@example.org', '[EMAIL_1];[EMAIL_2]'],
  ])('redacts an email: %s', (_description, input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['no dot in domain', 'a@b'],
    ['handle without local part', '@handle'],
    ['localhost has no TLD', 'user@localhost'],
    ['no at sign', 'jane.example.com'],
    ['single-letter TLD', 'a@b.c'],
  ])('leaves a non-email alone: %s', (_description, input) => {
    expect(redact(input).text).toBe(input);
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

  it.each([
    ['F strict valid', 'my fin is F1234567N', 'my fin is [NRIC_1]'],
    ['G strict valid', 'G1234567X', '[NRIC_1]'],
    ['M strict valid', 'M1234567K', '[NRIC_1]'],
    ['F strict bad checksum (fail closed)', 'F1234567A', '[NRIC_1]'],
    ['G strict bad checksum (fail closed)', 'G1234567A', '[NRIC_1]'],
    ['M strict bad checksum (fail closed)', 'M1234567A', '[NRIC_1]'],
    ['F loose valid', 'f 1234567 n', '[NRIC_1]'],
    ['G loose valid', 'g-1234567-x', '[NRIC_1]'],
    ['M loose valid', 'm 1234567 k', '[NRIC_1]'],
    ['next to a comma', 'S1234567D, thanks', '[NRIC_1], thanks'],
    ['in parentheses', '(S1234567D)', '([NRIC_1])'],
    ['after a colon', 'NRIC:S1234567D.', 'NRIC:[NRIC_1].'],
    ['in quotes', '"T1234567J"', '"[NRIC_1]"'],
  ])('redacts an NRIC/FIN: %s', (_description, input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['F loose bad checksum', 'f1234567a'],
    ['G loose bad checksum', 'g 1234567 a'],
    ['M loose bad checksum', 'm1234567a'],
    ['lowercase strict-shape bad checksum', 's1234567a'],
    ['unknown prefix', 'A1234567D'],
    ['six digits', 'S123456D'],
  ])('leaves a non-NRIC alone: %s', (_description, input) => {
    expect(redact(input).text).toBe(input);
  });

  it('numbers F, G and M NRICs separately', () => {
    expect(redact('F1234567N G1234567X M1234567K').text).toBe('[NRIC_1] [NRIC_2] [NRIC_3]');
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
    ['９１２３４５６７', '[PHONE_1]'],
    ['＋６５ ９１２３ ４５６７', '[PHONE_1]'],
    ['9１2３4５6７', '[PHONE_1]'],
    ['+６５ 9123 ４５６７', '[PHONE_1]'],
    ['電話：９１２３４５６７。', '電話：[PHONE_1]。'],
    ['ｃａｌｌ ｍｅ ａｔ ９１２３４５６７！', 'ｃａｌｌ ｍｅ ａｔ [PHONE_1]！'],
    ['９１２３－４５６７', '[PHONE_1]'],
    ['９１２３ － ４５６７', '[PHONE_1]'],
    ['（＋６５）９１２３４５６７', '[PHONE_1]'],
    ['＋４４．２０．７９４６．０９５８', '[PHONE_1]'],
  ])('redacts full-width %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  // An international number ending a sentence (`. `) must not run into the next number.
  it.each([
    [
      'Call +44 20 7946 0958. 9123 4567 is my SG line',
      'Call [PHONE_1]. [PHONE_2] is my SG line',
      ['+44 20 7946 0958', '9123 4567'],
    ],
    ['+4400000000. 9000-0000', '[PHONE_1]. [PHONE_2]', ['+4400000000', '9000-0000']],
    [
      'Call ＋４４ ２０ ７９４６ ０９５８． ９１２３ ４５６７ now',
      'Call [PHONE_1]． [PHONE_2] now',
      ['＋４４ ２０ ７９４６ ０９５８', '９１２３ ４５６７'],
    ],
  ])(
    'stops an international number at a full stop plus space: %s',
    (input, expected, originals) => {
      const r = redact(input);
      expect(r.text).toBe(expected);
      expect(r.mapping.get('[PHONE_1]')).toBe(originals[0]);
      expect(r.mapping.get('[PHONE_2]')).toBe(originals[1]);
    },
  );

  it.each([
    '+44.20.7946.0958',
    '+44 20 7946 0958',
    '+1 (415) 555-0100',
    '+65 9123 4567',
    '＋４４．２０．７９４６．０９５８',
  ])('still redacts %s as one placeholder', (input) => {
    const r = redact(input);
    expect(r.text).toBe('[PHONE_1]');
    expect(r.mapping.get('[PHONE_1]')).toBe(input);
  });

  // A stray full-width digit next to an ASCII number must not defeat the digit guards (HEAD redacted these).
  it.each([
    ['１91234567', '１[PHONE_1]'],
    ['91234567８', '[PHONE_1]８'],
  ])('redacts an ASCII phone beside a stray full-width digit: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it('shares one placeholder between full-width and ASCII forms of the same number', () => {
    const r = redact('９１２３４５６７ or 91234567');
    expect(r.text).toBe('[PHONE_1] or [PHONE_1]');
    expect(r.counts.PHONE).toBe(1);
  });

  it('maps a full-width phone to the original full-width substring', () => {
    const r = redact('電話：＋６５ ９１２３ ４５６７。');
    expect(r.mapping.get('[PHONE_1]')).toBe('＋６５ ９１２３ ４５６７');
  });

  it.each(['１２３４５６７８', '９１２３４５６', '９１２３４５６７８９'])(
    'leaves full-width non-phone %s alone',
    (input) => {
      expect(redact(input).text).toBe(input);
    },
  );

  it('folds every full-width digit, ０ to ９, at both ends of the range', () => {
    const r = redact('９０１２３４５６ and ８７６５４３２９');
    expect(r.text).toBe('[PHONE_1] and [PHONE_2]');
    expect(r.mapping.get('[PHONE_2]')).toBe('８７６５４３２９');
  });

  it('numbers a full-width and an ASCII phone in one string separately, keeping surrounding text', () => {
    const r = redact('before ９１２３ ４５６７, between 6123-4567 after');
    expect(r.text).toBe('before [PHONE_1], between [PHONE_2] after');
    expect(r.mapping.get('[PHONE_1]')).toBe('９１２３ ４５６７');
    expect(r.mapping.get('[PHONE_2]')).toBe('6123-4567');
  });

  it('keeps text before, between and after multiple full-width and international matches', () => {
    expect(redact('a ＋６５ ９１２３ ４５６７, b +44 20 7946 0958 c').text).toBe(
      'a [PHONE_1], b [PHONE_2] c',
    );
  });

  it('known miss: mathematical-bold digits in a phone', () => {
    expect(redact('𝟗𝟏𝟐𝟑𝟒𝟓𝟔𝟕').text).toBe('𝟗𝟏𝟐𝟑𝟒𝟓𝟔𝟕');
  });

  it('known miss: Arabic-Indic digits in a phone', () => {
    expect(redact('٩١٢٣٤٥٦٧').text).toBe('٩١٢٣٤٥٦٧');
  });

  it('known miss: full-width NRIC', () => {
    expect(redact('Ｓ１２３４５６７Ａ').text).toBe('Ｓ１２３４５６７Ａ');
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

  it('accepted false positive: a 4+4 digit pair starting 3/6/8/9 is treated as a phone', () => {
    expect(redact('Vitamin D 3000-4000 IU').text).toBe('Vitamin D [PHONE_1] IU');
    expect(redact('walk 8000 9000 steps').text).toBe('walk [PHONE_1] steps');
  });

  it.each([
    ['+1 415.555.0132', '[PHONE_1]'],
    ['9123 - 4567', '[PHONE_1]'],
  ])('phone separators: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['+65\u00a09123\u00a04567', '[PHONE_1]'],
    ['+44\u00a020\u00a07946\u00a00958', '[PHONE_1]'],
    ['9123\u20134567', '[PHONE_1]'],
  ])('phone with non-breaking space or en dash: %j', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['leading 3', '31234567'],
    ['leading 6', '61234567'],
    ['leading 8', '81234567'],
    ['leading 9', '91234567'],
  ])('SG number with %s is a phone', (_description, input) => {
    expect(redact(input).text).toBe('[PHONE_1]');
  });

  it.each([
    ['leading 1', '11234567'],
    ['leading 2', '21234567'],
    ['leading 4', '41234567'],
    ['leading 5', '51234567'],
    ['leading 7', '71234567'],
  ])('8 digits with %s is not an SG phone', (_description, input) => {
    expect(redact(input).text).toBe(input);
  });

  it.each([
    ['+65 and a space', '+65 91234567'],
    ['+65 and no separator', '+6591234567'],
    ['+65 and a hyphen', '+65-9123-4567'],
    ['+65 and a non-breaking space', '+65\u00a091234567'],
    ['+65 and an en dash', '+65\u201391234567'],
    ['(+65) and no separator', '(+65)91234567'],
    ['(+65) and a space', '(+65) 9123 4567'],
    ['(+65) and a hyphen', '(+65)-91234567'],
  ])('+65 form: %s', (_description, input) => {
    expect(redact(input).text).toBe('[PHONE_1]');
  });

  it.each([
    ['trunk zero in brackets', '+44 (0) 20 7946 0958', '[PHONE_1]'],
    ['brackets around the middle group', '+1 415 (555) 0132', '[PHONE_1]'],
    ['dots', '+49.30.1234.5678', '[PHONE_1]'],
    ['no separators', '+442079460958', '[PHONE_1]'],
  ])('international: %s', (_description, input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['at the start', '91234567 is my number', '[PHONE_1] is my number'],
    ['at the end', 'my number is 91234567', 'my number is [PHONE_1]'],
    ['in parentheses', '(91234567)', '([PHONE_1])'],
    ['before a full stop', 'call 91234567.', 'call [PHONE_1].'],
    ['before a comma', '91234567, thanks', '[PHONE_1], thanks'],
    ['after a colon', 'phone:91234567', 'phone:[PHONE_1]'],
    ['in quotes', '"9123 4567"', '"[PHONE_1]"'],
  ])('phone position and punctuation: %s', (_description, input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it('reuses one placeholder across (+65), +65- and bare forms', () => {
    const r = redact('(+65) 9123 4567, +65-91234567 and 91234567');
    expect(r.text).toBe('[PHONE_1], [PHONE_1] and [PHONE_1]');
    expect(r.counts.PHONE).toBe(1);
  });

  it('known miss: a bare 65 prefix with no separator is not redacted', () => {
    expect(redact('6591234567').text).toBe('6591234567');
  });

  // A dot followed by whitespace ends an international number (stops sentence run-on leaks), so these split.
  it.each(['+1. 415 555 0132', '+44 20. 7946 0958'])(
    'known miss: dot followed by a space inside an international number: %s',
    (input) => {
      expect(redact(input).text).toBe(input);
    },
  );

  it('known miss: a dot after +65 leaves the prefix but still hides the number', () => {
    expect(redact('+65. 9123 4567').text).toBe('+65. [PHONE_1]');
  });

  // Mixed width: the ASCII pass or the folded pass alone cannot see the whole number, so a part stays.
  it.each([
    ['(＋65) 9123 4567', '(＋65) [PHONE_1]'],
    ['+６５ 9123 4567', '+６５ [PHONE_1]'],
    ['+1 415 555 01３２', '[PHONE_1]３２'],
  ])('known miss: mixed-width number leaves the full-width part: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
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

  it.each(['born in 1990s', 'born in the 1980s', 'born 1990s'])(
    'leaves a decade alone in %s',
    (input) => {
      const r = redact(input);
      expect(r.text).toBe(input);
      expect(r.mapping.size).toBe(0);
    },
  );

  it.each([
    ['born 1990', 'born [DOB_1]'],
    ['born in 1990.', 'born in [DOB_1].'],
    ['born in 1990,', 'born in [DOB_1],'],
    ['born in 1990!', 'born in [DOB_1]!'],
    ['born in 1990', 'born in [DOB_1]'],
  ])('still redacts a bare birth year in %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['born 1/2/1990s', 'born [DOB_1]s'],
    ['born on 12 March 1990s', 'born on [DOB_1]s'],
  ])('pins full dates followed by a letter in %s (date still redacted)', (input, expected) => {
    expect(redact(input).text).toBe(expected);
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

  it.each([
    ['date of birth: 1990/03/03', 'date of birth: [DOB_1]'],
    ['born 1990-3-3', 'born [DOB_1]'],
    ['born 3rd of March 1990', 'born [DOB_1]'],
    ['DOB=03/03/1990', 'DOB=[DOB_1]'],
  ])('DOB variants: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it('allows one newline after a cue', () => {
    expect(redact('my date of birth\n03/03/1990').text).toBe('my date of birth\n[DOB_1]');
  });

  it.each([
    ['DOB', 'DOB 03/03/1990'],
    ['dob lowercase', 'dob 03/03/1990'],
    ['D.O.B.', 'D.O.B. 03/03/1990'],
    ['d.o.b without trailing dot', 'd.o.b 03/03/1990'],
    ['DoB mixed case', 'DoB: 03/03/1990'],
    ['date of birth', 'date of birth 03/03/1990'],
    ['Date Of Birth mixed case', 'Date Of Birth: 03/03/1990'],
    ['birthday', 'birthday 03/03/1990'],
    ['BIRTHDAY uppercase', 'BIRTHDAY 03/03/1990'],
    ['birth date', 'birth date 03/03/1990'],
    ['Birth Date mixed case', 'Birth Date: 03/03/1990'],
    ['born', 'born 03/03/1990'],
    ['BORN uppercase', 'BORN 03/03/1990'],
  ])('cue spelling: %s', (_description, input) => {
    expect(redact(input).text).toMatch(/\[DOB_1\]$/);
    expect(redact(input).text).not.toContain('1990');
  });

  it.each([
    ['d/m/yy', 'DOB 3/3/90', 'DOB [DOB_1]'],
    ['d/m/yyyy', 'DOB 3/3/1990', 'DOB [DOB_1]'],
    ['dd.mm.yy', 'DOB 03.03.90', 'DOB [DOB_1]'],
    ['yyyy/mm/dd', 'DOB 1990/03/03', 'DOB [DOB_1]'],
    ['yyyy.mm.dd', 'DOB 1990.03.03', 'DOB [DOB_1]'],
    ['d Mon yy', 'DOB 3 Mar 90', 'DOB [DOB_1]'],
    ['d Mon yyyy', 'DOB 3 Mar 1990', 'DOB [DOB_1]'],
    ['d-Mon-yy', 'DOB 3-Sep-90', 'DOB [DOB_1]'],
    ['d Sept yyyy', 'DOB 3 Sept 1990', 'DOB [DOB_1]'],
    ['d full month yyyy', 'DOB 3 September 1990', 'DOB [DOB_1]'],
    ['Mon d yyyy', 'DOB Mar 3 1990', 'DOB [DOB_1]'],
    ['Mon. d, yyyy', 'DOB Mar. 3, 1990', 'DOB [DOB_1]'],
    ['Sept d, yyyy', 'DOB Sept 3, 1990', 'DOB [DOB_1]'],
    ['full month d yyyy', 'DOB September 3 1990', 'DOB [DOB_1]'],
    ['Mon yyyy', 'DOB Mar 1990', 'DOB [DOB_1]'],
    ['full month, yyyy', 'DOB September, 1990', 'DOB [DOB_1]'],
    ['bare 19xx year', 'born in 1985', 'born in [DOB_1]'],
    ['bare 20xx year', 'born in 2004', 'born in [DOB_1]'],
  ])('date shape and year form: %s', (_description, input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['one filler word', 'born on 03/03/1990', 'born on [DOB_1]'],
    ['three filler words', 'born a b c 1990', 'born a b c [DOB_1]'],
  ])('filler words up to the limit: %s', (_description, input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['four filler words', 'born one two three four 03/03/1990'],
    ['four filler words after birthday', 'my birthday is really on the 1990-03-03'],
    ['bare year outside 1900-2099', 'born in 1890'],
  ])('left alone: %s', (_description, input) => {
    expect(redact(input).text).toBe(input);
  });

  // Redacted, as on HEAD: only a following letter blocks a bare year (`1990s`), so `_` still redacts.
  // A `\b` after the year was not used for that reason: `_` is a word character.
  it.each([
    ['born in 1990_', 'born in [DOB_1]_'],
    ['born 1990_x', 'born [DOB_1]_x'],
  ])('redacts a bare year not followed by a letter: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it('known miss: a year glued to a letter is not a DOB (kept so decades like 1990s stay intact)', () => {
    expect(redact('born 1990in Singapore').text).toBe('born 1990in Singapore');
  });

  it('known miss: full-width DOB', () => {
    expect(redact('born １９９０－０１－０１').text).toBe('born １９９０－０１－０１');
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

  it('redacts up to four name words', () => {
    expect(redact('my name is Jason Tan Wei Ming').text).toBe('my name is [NAME_1]');
    expect(redact('I am Jason Tan Wei Ming').text).toBe('I am [NAME_1]');
  });

  it.each([
    ["I'm Worried I'm Aisha Tan", "I'm Worried I'm [NAME_1]"],
    ['I am Sorry I am Aisha', 'I am Sorry I am [NAME_1]'],
    ['call me and my name is Tan', 'call me and my name is [NAME_1]'],
    ['Name: my name is Tan Wei', 'Name: my name is [NAME_1]'],
  ])('a rejected name run does not swallow the next cue: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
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

  it('allows one newline after a cue', () => {
    expect(redact('Name:\nTan Wei Ming').text).toBe('Name:\n[NAME_1]');
  });

  it.each([
    ['Mr', 'Mr Tan', 'Mr [NAME_1]'],
    ['Mrs', 'Mrs Tan', 'Mrs [NAME_1]'],
    ['Ms', 'Ms Tan', 'Ms [NAME_1]'],
    ['Miss', 'Miss Tan', 'Miss [NAME_1]'],
    ['Dr', 'Dr Tan', 'Dr [NAME_1]'],
    ['Prof', 'Prof Tan', 'Prof [NAME_1]'],
    ['Mr with full stop', 'Mr. Tan', 'Mr. [NAME_1]'],
    ['Mrs with full stop', 'Mrs. Tan', 'Mrs. [NAME_1]'],
    ['Ms with full stop', 'Ms. Tan', 'Ms. [NAME_1]'],
    ['Prof with full stop', 'Prof. Tan', 'Prof. [NAME_1]'],
    ['Miss with two words', 'Miss Tan Wei', 'Miss [NAME_1]'],
    ['Prof with two words', 'Prof. Lee Wei', 'Prof. [NAME_1]'],
  ])('honorific: %s', (_description, input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it.each([
    ['strong cue in uppercase', 'MY NAME IS TAN', 'MY NAME IS [NAME_1]'],
    ['strong cue name in lowercase', 'my name is tan', 'my name is [NAME_1]'],
    ['call me in uppercase', 'CALL ME Wei', 'CALL ME [NAME_1]'],
  ])('strong cues ignore case: %s', (_description, input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it("lowercase i'm is still a weak cue (better than the documented miss)", () => {
    expect(redact("i'm Tan").text).toBe("i'm [NAME_1]");
  });

  it.each([
    ['DR uppercase honorific', 'DR Tan'],
    ['MR uppercase honorific', 'MR Tan'],
    ['lowercase mr', 'mr tan'],
    ['uppercase I AM', 'I AM Tan'],
    ['uppercase THIS IS', 'THIS IS Tan'],
    ['lowercase name after weak cue', "I'm tan"],
  ])('known miss: %s', (_description, input) => {
    expect(redact(input).text).toBe(input);
  });
});

describe('redact placeholders and mapping', () => {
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

  it('numbers each category independently', () => {
    const r = redact('a@example.com 91234567 S1234567D b@example.org 81234567');
    expect(r.text).toBe('[EMAIL_1] [PHONE_1] [NRIC_1] [EMAIL_2] [PHONE_2]');
    expect(r.counts).toEqual({ EMAIL: 2, PHONE: 2, NRIC: 1, DOB: 0, NAME: 0 });
  });

  it('keeps mapping keys in first-seen order', () => {
    const r = redact('b@example.org then a@example.com');
    expect([...r.mapping.entries()]).toEqual([
      ['[EMAIL_1]', 'b@example.org'],
      ['[EMAIL_2]', 'a@example.com'],
    ]);
  });
});

describe('redact unicode and zero-width characters', () => {
  it('handles decomposed and zero-width characters in names', () => {
    expect(redact('my name is Nguye\u0302\u0303n Va\u0306n An').text).toBe('my name is [NAME_1]');
    expect(redact('my name is Tan\u200bWei Ming').text).toBe('my name is [NAME_1]');
  });

  it.each([
    ['inside a phone', '9123\u200b4567', '[PHONE_1]'],
    ['inside an NRIC', 'S123\u200c4567D', '[NRIC_1]'],
    ['inside an email', 'jane\u200d@example.com', '[EMAIL_1]'],
    ['byte order mark before text', '\ufeffmy name is Tan', 'my name is [NAME_1]'],
    ['inside a DOB', 'born 03/03/\u200b1990', 'born [DOB_1]'],
  ])('zero-width characters do not hide PII: %s', (_description, input, expected) => {
    expect(redact(input).text).toBe(expected);
  });

  it('keeps the stripped original in the mapping', () => {
    expect(redact('9123\u200b4567').mapping.get('[PHONE_1]')).toBe('91234567');
  });

  it('composes a decomposed accent before matching', () => {
    expect(redact('my name is Jose\u0301').mapping.get('[NAME_1]')).toBe('Jos\u00e9');
  });
});

describe('redact privacy of the result object', () => {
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

  // Far above the chat limit: many matches must not make the phone pass quadratic.
  it('stays fast on 200k characters holding many phones', () => {
    const input = '91234567 '.repeat(22_222);
    const start = performance.now();
    redact(input);
    expect(performance.now() - start).toBeLessThan(BOUND_MS);
  });
});
