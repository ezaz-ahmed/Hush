import { describe, expect, it } from 'vitest';
import { redact } from './redact.js';

const LEFT_INTACT = [
  'Finasteride 1 mg daily is the usual dose for hair loss.',
  'Is 5 mg of Minoxidil foam too strong?',
  'Can I take 2.5mg of Finasteride every other day?',
  'Semaglutide starts at 0.25 mg weekly and goes up slowly.',
  'The 5% Minoxidil solution costs $45 per bottle.',
  'Our clinic is open 9am-6pm, Mon-Fri.',
  'I have been losing hair since 2019 and it is getting worse.',
  'My last consultation was on 12/03/2024, can I get a refill?',
  'Results usually show after 3 to 6 months of treatment.',
  'My BMI is 31.4 and I want to lose weight.',
  'Dutasteride is 0.5 mg once a day.',
  'Is it normal to see shedding in the first 8 weeks?',
  "I'm worried about side effects of Finasteride.",
  "I'm taking Minoxidil twice a day.",
  "I'm not sure whether Semaglutide is right for me.",
  'Read more at https://hush.example.com/faq/hair-loss for details.',
  'Visit www.hush.example.com/pricing to see plans.',
  'Consultations cost $29 and follow-ups cost $19.',
  'The programme runs for 12 weeks with a check-in every 4 weeks.',
  'I weigh 92 kg and my goal is 78 kg.',
  'Will a 10% weight loss improve my blood pressure?',
  'Sildenafil 50 mg should be taken about an hour before sex.',
  'Tadalafil 5 mg daily is sometimes prescribed for ED.',
  'Delivery takes 3-5 working days.',
  'Can I order 90 tablets instead of 30?',
  'I started treatment in March 2023 and saw results by June.',
  'My appointment is at 2:30pm on 5 June.',
  'Does Semaglutide cause nausea in the first 2 weeks?',
  'Is a 1.7 mg dose of Semaglutide available?',
  'I have had erectile issues for about 6 months.',
  'How many sessions are in the 24-week plan?',
  'My waist is 102 cm and my height is 175 cm.',
  'Order 12345 was delivered yesterday.',
  'Is $1,250 the total cost for the year?',
  'Reference code 1234567 is not working.',
  'Case number 12345678 is still open.',
  'Ticket 22345678 has no update.',
  'Reference 45678901 was not found.',
  'Invoice 52345678 shows an old address.',
  'Parcel 72345678 is delayed.',
  'The helpline is open 8am-10pm every day.',
  "I'm 35 years old and noticing a receding hairline.",
  "Can I use Minoxidil if I'm pregnant?",
  'Should I stop Finasteride before a blood test?',
  'Does the clinic ship to Singapore?',
  'Is 1 mg of Finasteride better than 5 mg?',
  'Weekly injections of 0.5 mg Semaglutide helped me lose 8 kg.',
  'I lost 3.5 kg in the first month.',
  'Save 20% on your first order with code HAIR20.',
  'Can I take Minoxidil 2% and Finasteride together?',
  'Telehealth visits last about 15-20 minutes.',
  'Is hair transplant surgery covered in the 2024 plan?',
  'I have had diabetes for 10 years.',
  'My dose went up to 1.0 mg in week 9.',
  'Does the 6-month plan include follow-up calls?',
  'Is the price $89 per month or $89 per quarter?',
  'Open Saturdays 10am-2pm.',
  'My cholesterol was 5.2 mmol/L last year.',
  'Can I take it with food at 7pm?',
  'Hair regrowth peaks around 12-18 months.',
  "I've had two doses of Semaglutide so far.",
  'Take 1 tablet at 8:00 each morning.',
  'Is the 2.5 mg tablet the same as the 5 mg one?',
  'The study followed 1500 men for 2 years.',
  'Can I get a refund within 14 days?',
  'My blood pressure was 130/85 this morning.',
  'The clinic is open 8:30 - 17:30 on weekdays.',
  'Call the hotline on 1800 123 4567 for help.',
  'My doctor coded it as E11.9 on the form.',
  'The scalp condition was coded L64.9 in my notes.',
  'Is app v2.3.1 the latest version?',
  'Batch S1234567 lot was recalled.',
  'Born in Singapore, I want to know about the dose.',
  'I am Concerned about hair shedding.',
  'My HbA1c was 6.8% in March and 6.1% in June.',
];

describe('redact false positives', () => {
  it.each(LEFT_INTACT)('left intact: %s', (input) => {
    const r = redact(input);
    expect(r.text).toBe(input);
    expect(r.mapping.size).toBe(0);
  });

  // Over-redaction the team decided to keep (safe direction); pinned so a change is deliberate.
  it.each([
    // 4+4 digit pair starting 3/6/8/9 fails closed (#38).
    ['3000 4000', '[PHONE_1]'],
    ['6000 8000', '[PHONE_1]'],
    // 8-digit order number with an SG shape: decision 1 in SPEC.md.
    ['order number 98765432', 'order number [PHONE_1]'],
    // Strict NRIC shape is always redacted, even with a bad checksum (#38).
    ['Lot T2024001A', 'Lot [NRIC_1]'],
    // Weak and honorific cues redact capitalised non-names: decision 4 in SPEC.md.
    ["I'm Hoping", "I'm [NAME_1]"],
    ["I'm Interested", "I'm [NAME_1]"],
    ["I'm Asian and wonder if the dose differs.", "I'm [NAME_1] and wonder if the dose differs."],
    ['This is Urgent', 'This is [NAME_1]'],
    ['This is Finasteride related', 'This is [NAME_1] related'],
    ['Mr Right', 'Mr [NAME_1]'],
  ])('accepted false positive: %s', (input, expected) => {
    expect(redact(input).text).toBe(expected);
  });
});
