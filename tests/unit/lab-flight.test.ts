import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
// The CI unit stage precedes tsc. CLI and external package probes use the built entry.
vi.mock('jielliuq', () => import('../../src/index.js'));
// @ts-expect-error Local Node experiment has no published TS surface.
import { stock, turnSamples } from '../../verification/lab-envelope.mjs';

it('keeps private handoff assumptions in sync with the extracted engine', () => {
  const source = readFileSync('src/flight/surfaceGlide.ts','utf8');
  expect(source).toContain(`releaseAcceleration = ${stock.glide.releaseAcceleration}, handoffSeconds = ${stock.glide.handoffSeconds}`);
  expect(readFileSync('src/flight/surfaceTrajectory.ts','utf8')).toContain('ctx.bodyRadius + 0.12 + acceleration * (end - start) ** 2 / 8');
});

it('distinguishes the first input tick from established bank and yaw authority', () => {
  const rows = turnSamples();
  expect(rows).toHaveLength(24);
  for (const row of rows) {
    expect(row.speed / row.radiusM).toBeGreaterThan(row.firstYawRate);
    if (!row.roll && row.speed === 102) expect(row.radiusM).toBeGreaterThan(170);
  }
});
