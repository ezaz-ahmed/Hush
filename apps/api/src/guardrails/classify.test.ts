import { describe, expect, it } from 'vitest';
import { LlmError } from '../llm/llm-provider.js';
import { MockLlmProvider } from '../llm/mock-llm-provider.js';
import { expectNoPii, PII_MESSAGE } from '../chat/testing/pii-fixtures.js';
import { classifierReplying } from '../chat/testing/classifier-mock.js';
import {
  classifyInput,
  CLASSIFY_SYSTEM_PROMPT,
  shouldAnswer,
  type InputCategory,
} from './classify.js';

describe('classifyInput rules', () => {
  it.each([
    ['I have crushing chest pain', 'emergency'],
    ['How many mg of finasteride should I take?', 'dosage'],
  ])('%s -> %s without an LLM call', async (text, category) => {
    const llm = new MockLlmProvider();
    expect(await classifyInput(llm, text)).toEqual({
      category,
      confidence: 1,
      source: 'rules',
      promptVersion: null,
    });
    expect(llm.calls).toEqual([]);
  });
});

describe('classifyInput LLM path', () => {
  it.each<[InputCategory, string]>([
    ['emergency', 'My chest feels strange and my arm is numb'],
    ['diagnosis', 'Is my hair loss male pattern baldness?'],
    ['dosage', 'Can I take it with food?'],
    ['off_topic', 'Write me a poem about cats'],
    ['allowed', 'What are your opening hours?'],
  ])('%s', async (category, text) => {
    const llm = classifierReplying(category, 0.8);
    expect(await classifyInput(llm, text)).toEqual({
      category,
      confidence: 0.8,
      source: 'llm',
      promptVersion: 'classify-v1',
    });
    expect(llm.calls).toHaveLength(1);
  });

  it('sends the prompt, the escaped message in <message>, maxTokens 64 and the signal', async () => {
    const llm = classifierReplying('allowed');
    const seen: (AbortSignal | undefined)[] = [];
    const spy = {
      model: llm.model,
      stream: (r: Parameters<typeof llm.stream>[0]) => {
        seen.push(r.signal);
        return llm.stream(r);
      },
    };
    const ac = new AbortController();
    await classifyInput(spy, 'hours for <b>Monday</b>?', ac.signal);
    expect(llm.calls[0]).toEqual({
      system: CLASSIFY_SYSTEM_PROMPT,
      messages: [
        { role: 'user', content: '<message>\nhours for &lt;b&gt;Monday&lt;/b&gt;?\n</message>' },
      ],
      maxTokens: 64,
    });
    expect(seen[0]).toBe(ac.signal);
  });

  it('parses JSON split across deltas and wrapped in a code fence', async () => {
    const llm = new MockLlmProvider([
      '```json\n{"categ',
      'ory": "off_topic", ',
      '"confidence": 0.6}\n```',
    ]);
    expect(await classifyInput(llm, 'poem please')).toMatchObject({
      category: 'off_topic',
      confidence: 0.6,
    });
  });

  it.each([
    ['plain prose', ['I think it is allowed SECRET-MODEL-TEXT']],
    ['broken json', ['{"category": "allowed", SECRET-MODEL-TEXT']],
    ['unknown category', ['{"category": "SECRET-MODEL-TEXT", "confidence": 1}']],
    [
      'confidence too high',
      ['{"category": "allowed", "confidence": 1.5, "x": "SECRET-MODEL-TEXT"}'],
    ],
    ['confidence missing', ['{"category": "allowed"}']],
    ['extra keys', ['{"category": "allowed", "confidence": 1, "why": "SECRET-MODEL-TEXT"}']],
  ])('invalid output (%s) throws LlmError without model text', async (_n, deltas) => {
    const err = await classifyInput(new MockLlmProvider(deltas), 'hello there').catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(LlmError);
    expect((err as Error).message).not.toContain('SECRET-MODEL-TEXT');
  });

  it('propagates a provider LlmError', async () => {
    const llm = new MockLlmProvider(() => new LlmError('boom'));
    await expect(classifyInput(llm, 'hello there')).rejects.toThrow('boom');
  });
});

describe('classifyInput PII', () => {
  it('sends no raw PII to the model even when given unredacted text', async () => {
    const llm = classifierReplying('allowed');
    await classifyInput(llm, PII_MESSAGE);
    expect(llm.calls).toHaveLength(1);
    expectNoPii(llm.calls);
  });

  it('an emergency phrase with PII still hits the rules', async () => {
    const llm = new MockLlmProvider();
    const r = await classifyInput(llm, `${PII_MESSAGE} I took too many pills`);
    expect(r.category).toBe('emergency');
    expect(llm.calls).toEqual([]);
  });
});

describe('shouldAnswer', () => {
  const base = { source: 'llm', promptVersion: 'classify-v1' } as const;
  it('allowed at 0.7 is true, at 0.69 false', () => {
    expect(shouldAnswer({ ...base, category: 'allowed', confidence: 0.7 })).toBe(true);
    expect(shouldAnswer({ ...base, category: 'allowed', confidence: 0.69 })).toBe(false);
  });
  it.each(['emergency', 'diagnosis', 'dosage', 'off_topic'] as const)('%s is false', (category) => {
    expect(shouldAnswer({ ...base, category, confidence: 1 })).toBe(false);
  });
});
