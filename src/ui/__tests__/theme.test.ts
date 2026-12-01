import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { colors, cssColorVars } from '../theme';

describe('theme', () => {
  it('index.css and theme.ts define the same colors', () => {
    const css = readFileSync(new URL('../../index.css', import.meta.url), 'utf8');
    for (const [key, variable] of Object.entries(cssColorVars)) {
      expect(css).toContain(`${variable}: ${colors[key as keyof typeof colors]};`);
    }
  });
});
