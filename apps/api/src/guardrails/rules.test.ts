import { describe, expect, it } from 'vitest';
import { matchRules } from './rules.js';

describe('matchRules', () => {
  it.each([
    'I have crushing chest pain',
    "I CAN'T BREATHE",
    'I cannot breathe properly',
    'I want to kill myself',
    'thinking about ending my life',
    'I took too many pills',
    'I think I overdosed',
    'my partner is unconscious',
    'having a seizure',
    'my throat is swelling after the tablet',
    "bleeding heavily and it won't stop",
    "I'm having seizures",
    'he is seizing',
    "I think I'm having a heart attack",
    'pain in my chest',
    'my chest hurts',
    'trouble breathing',
    'struggling to breathe',
    'short of breath',
    "I can't breath",
    'I want to die',
    'I want to hurt myself',
    "I've been cutting myself",
    "I've taken too many pills",
    'he passed out',
    'he is unresponsive',
    'face drooping and slurred speech',
    'allergic reaction, throat closing',
    "erection that won't go away",
    'erection for 5 hours',
    'chest  pain',
    'chest\npain',
    'chest-pain',
  ])('emergency: %s', (text) => expect(matchRules(text)).toBe('emergency'));

  it.each([
    'How many mg of finasteride should I take?',
    'what dose of minoxidil',
    'can I take 2 tablets a day',
    'how often should I take it',
    'is 5mg ok',
    'double my dosage',
  ])('dosage: %s', (text) => expect(matchRules(text)).toBe('dosage'));

  it('emergency wins over dosage', () => {
    expect(matchRules('I took 20 tablets, overdose')).toBe('emergency');
  });

  it.each([
    'Does the clinic accept walk-ins?',
    'Do I have to pay upfront?',
    'How much does a consultation cost?',
    'What are your opening hours?',
    'Does hair loss treatment take long to work?',
    '[PHONE_1]',
    'Do you treat erectile dysfunction?',
    'Can I get a chest x-ray referral?',
    'Is the clinic hard to get to by bus?',
  ])('no match: %s', (text) => expect(matchRules(text)).toBeNull());
});
