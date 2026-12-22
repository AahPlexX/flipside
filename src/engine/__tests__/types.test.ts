import { describe, expect, it } from 'vitest';

import { createDefaultChain } from '../engine';
import { CHAIN_STAGE_ORDER } from '../types';

describe('CHAIN_STAGE_ORDER', () => {
  it('ends with the limiter (last peak-altering stage)', () => {
    expect(CHAIN_STAGE_ORDER[CHAIN_STAGE_ORDER.length - 1]).toBe('limiter');
  });

  it('lists every ChainSpec stage exactly once', () => {
    const specKeys = Object.keys(createDefaultChain()).sort();

    expect([...CHAIN_STAGE_ORDER].sort()).toEqual(specKeys);
    expect(new Set(CHAIN_STAGE_ORDER).size).toBe(CHAIN_STAGE_ORDER.length);
  });
});

describe('createDefaultChain', () => {
  it('keeps the limiter enabled at the -1 dB ceiling', () => {
    expect(createDefaultChain().limiter).toEqual({
      enabled: true,
      ceilingDb: -1,
    });
  });
});
