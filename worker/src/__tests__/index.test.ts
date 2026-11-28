import { describe, expect, it } from 'vitest';
import {
  parseAllowedOrigins,
  resolveAllowedOrigin,
} from '../index.ts';

describe('worker strict CORS origin validation', () => {
  it('ignores wildcard entries and normalizes trailing slashes', () => {
    const allowed = parseAllowedOrigins(
      'https://robin.github.io/, *, http://localhost:5173 ',
    );
    expect(allowed.has('https://robin.github.io')).toBe(true);
    expect(allowed.has('http://localhost:5173')).toBe(true);
    expect(allowed.has('*')).toBe(false);
  });

  it('matches only exact allowlisted origins', () => {
    const env = {
      ALLOWED_ORIGINS: 'https://robin.github.io,http://localhost:5173',
    };

    const allowedReq = new Request('https://worker.dev/tiles/13/4211/2701', {
      headers: { Origin: 'https://robin.github.io' },
    });
    expect(resolveAllowedOrigin(allowedReq, env)).toBe('https://robin.github.io');

    const disallowedReq = new Request('https://worker.dev/tiles/13/4211/2701', {
      headers: { Origin: 'https://evil.example.com' },
    });
    expect(resolveAllowedOrigin(disallowedReq, env)).toBeNull();

    const missingOriginReq = new Request('https://worker.dev/tiles/13/4211/2701');
    expect(resolveAllowedOrigin(missingOriginReq, env)).toBeNull();
  });
});
