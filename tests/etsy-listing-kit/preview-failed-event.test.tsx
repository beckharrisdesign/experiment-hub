import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const { track, prepareUpload } = vi.hoisted(() => ({ track: vi.fn(), prepareUpload: vi.fn() }));
vi.mock('@/lib/etsy-listing-kit/analytics', async (orig) => ({
  ...(await orig<typeof import('@/lib/etsy-listing-kit/analytics')>()),
  track,
}));
vi.mock('@/lib/etsy-listing-kit/shrink', async (orig) => ({
  ...(await orig<typeof import('@/lib/etsy-listing-kit/shrink')>()),
  prepareUpload,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

import Landing from '@/app/etsy-listing-kit/page';

beforeEach(() => {
  track.mockReset();
  // By default a file goes as picked, as a small one does.
  prepareUpload.mockReset().mockImplementation(async (f: File) => f);
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('matchMedia', vi.fn().mockImplementation((q: string) => ({
    matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  })));
  URL.createObjectURL = vi.fn(() => 'blob:thumb');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

function failWith(reply: () => Promise<unknown>) {
  vi.stubGlobal('fetch', vi.fn(reply));
  const { container } = render(<Landing />);
  fireEvent.click(screen.getByRole('radio', { name: /embroidery/i }));
  const input = container.querySelector('input[type="file"]')!;
  fireEvent.change(input, { target: { files: [new File([new Uint8Array(2048)], 'd.png', { type: 'image/png' })] } });
  fireEvent.click(screen.getByRole('button', { name: /preview my 6 listing images/i }));
}

const failed = () => track.mock.calls.find(([name]) => name === 'preview_failed')?.[1];

// A burst-3 visitor's preview failed on 2026-12-05 with nothing to say why:
// the event now carries what a readout needs to tell the causes apart.
describe('preview_failed says why', () => {
  it('carries the reply status and the file it was sent', async () => {
    failWith(async () => ({ ok: false, status: 422, json: async () => ({ error: 'We couldn’t read that design' }) }));
    await waitFor(() => expect(failed()).toBeDefined());
    expect(failed()).toMatchObject({
      reason: 'We couldn’t read that design',
      status: 422,
      file_type: 'image/png',
      file_size_mb: 0,
      product_type: 'embroidery',
    });
  });

  it('a platform refusal with no JSON body still records its status', async () => {
    failWith(async () => ({ ok: false, status: 413, json: async () => { throw new SyntaxError('not json'); } }));
    await waitFor(() => expect(failed()).toBeDefined());
    expect(failed()).toMatchObject({ status: 413, reason: expect.stringMatching(/too big/i) });
  });

  it('describes the file actually sent when a large one was shrunk first', async () => {
    const shrunk = new File([new Uint8Array(3 * 1024 * 1024)], 'd.jpg', { type: 'image/jpeg' });
    prepareUpload.mockResolvedValueOnce(shrunk);
    failWith(async () => ({ ok: false, status: 422, json: async () => ({ error: 'bad' }) }));
    await waitFor(() => expect(failed()).toBeDefined());
    expect(failed()).toMatchObject({ file_type: 'image/jpeg', file_size_mb: 3, shrunk: true });
  });

  it('a file that could not be prepared is described as it was picked', async () => {
    prepareUpload.mockRejectedValueOnce(new Error('This browser couldn’t prepare that file.'));
    failWith(async () => ({ ok: true, status: 200, json: async () => ({}) }));
    await waitFor(() => expect(failed()).toBeDefined());
    expect(failed()).toMatchObject({ status: 0, file_type: 'image/png', shrunk: false });
  });

  it('no reply at all is status 0', async () => {
    failWith(async () => { throw new TypeError('Load failed'); });
    await waitFor(() => expect(failed()).toBeDefined());
    expect(failed()).toMatchObject({ status: 0, reason: 'Load failed' });
  });
});
