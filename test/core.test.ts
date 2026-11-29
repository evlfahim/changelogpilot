import { describe, it, expect } from 'vitest';
import { draftChangelog, CORE_VERSION } from '../src/core/index.js';

describe('core', () => {
  it('exposes a version', () => {
    expect(CORE_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('drafts a changelog with an Added section', () => {
    const result = draftChangelog({ version: '1.0.0', commits: ['feat: x'] });
    expect(result.version).toBe('1.0.0');
    expect(result.sections.Added).toContain('feat: x');
  });
});
