/**
 * PR 703 review: shrinking a large file takes a moment. If the visitor picks
 * another file meanwhile, the old one must never be sent (checkout would charge
 * for a design no longer selected), and the file controls are off while busy.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

let finishShrink!: (f: File) => void;
vi.mock('@/lib/etsy-listing-kit/shrink', () => ({
  prepareUpload: vi.fn(() => new Promise<File>((r) => { finishShrink = r; })),
}));

import Landing from '@/app/etsy-listing-kit/page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  URL.createObjectURL = vi.fn(() => 'blob:thumb');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

const png = (name: string) => new File([new Uint8Array([1])], name, { type: 'image/png' });
const pick = (container: HTMLElement, f: File) => {
  // The upload waits for a type (elk-wall-art-pack 3.13).
  const embroidery = screen.getByRole('radio', { name: /embroidery/i });
  if (!(embroidery as HTMLInputElement).checked) fireEvent.click(embroidery);
  fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [f] } });
};

describe('ELK upload replaced while it is being prepared', () => {
  it('turns off the file controls while the preview is being built', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    const { container } = render(<Landing />);
    pick(container, png('first.png'));
    fireEvent.click(screen.getByRole('button', { name: /preview my 6 listing images/i }));
    expect(await screen.findByRole('button', { name: /choose a different file/i })).toBeDisabled();
  });

  it('never sends the old file once another one is selected', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { container } = render(<Landing />);
    const first = png('first.png');
    pick(container, first);
    fireEvent.click(screen.getByRole('button', { name: /preview my 6 listing images/i }));
    await screen.findByRole('button', { name: /building your 6 images/i });

    pick(container, png('second.png'));
    finishShrink(first);

    await waitFor(() => expect(screen.getByRole('button', { name: /preview my 6 listing images/i })).toBeEnabled());
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByText(/second\.png looks good/i)).toBeInTheDocument();
  });
});
