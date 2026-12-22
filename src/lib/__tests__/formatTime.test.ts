import { describe, expect, it } from 'vitest';

import { formatTime } from '../formatTime';

describe('formatTime', () => {
  it('formats zero', () => {
    expect(formatTime(0)).toBe('0:00.0');
  });

  it('formats minutes, padded seconds, and tenths', () => {
    expect(formatTime(75.34)).toBe('1:15.3');
    expect(formatTime(605.5)).toBe('10:05.5');
  });

  it('truncates rather than rounds', () => {
    expect(formatTime(59.99)).toBe('0:59.9');
  });

  it('keeps counting minutes past an hour', () => {
    expect(formatTime(3600.5)).toBe('60:00.5');
  });

  it('treats negative and non-finite values as zero', () => {
    expect(formatTime(-4)).toBe('0:00.0');
    expect(formatTime(Number.NaN)).toBe('0:00.0');
    expect(formatTime(Infinity)).toBe('0:00.0');
  });
});
