/**
 * elk-wall-art-pack (Figma 02.1, frame 4:89): the landing page offers only the
 * pack. Upload is the first action; no listing-URL field or free-check wording
 * on the page, in its title or in its share text.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import Landing from '@/app/etsy-listing-kit/page';
import { metadata } from '@/app/etsy-listing-kit/layout';
import { landingProductType, landingVibe } from '@/lib/etsy-listing-kit/upload';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const FREE_CHECK = /free|listing url|paste your listing|check my listing|actually finished/i;

describe('Landing page offers only the pack', () => {
  it('leads with the pack: hero, price, and upload as the first action', () => {
    render(<Landing />);
    expect(screen.getByRole('heading', { level: 1, name: /six listing photos from one design file/i })).toBeInTheDocument();
    expect(screen.getAllByText(/\$3/).length).toBeGreaterThan(0);
    const buttons = screen.getAllByRole('button');
    expect(buttons[0]).toHaveAccessibleName(/choose file/i);
  });

  it('has no listing-URL field and no free-check wording', () => {
    const { container } = render(<Landing />);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(container.textContent).not.toMatch(FREE_CHECK);
  });

  it('keeps free-check wording out of the title and share text', () => {
    const shared = JSON.stringify([metadata.title, metadata.description, metadata.openGraph, metadata.twitter]);
    expect(shared).not.toMatch(FREE_CHECK);
    expect(String(metadata.title)).toMatch(/six listing photos/i);
  });

  it('names embroidery in the hero and the upload by default', () => {
    render(<Landing />);
    expect(screen.getByText(/upload your embroidery design/i)).toBeInTheDocument();
    expect(screen.getByText(/drop your embroidery design here/i)).toBeInTheDocument();
  });

  it('speaks to wall art when the link asks for it, with no embroidery or hoop wording', async () => {
    window.history.replaceState(null, '', '/etsy-listing-kit?type=wall-art');
    try {
      const { container } = render(<Landing />);
      expect(await screen.findByText(/upload your print and get six styled wall-art photos/i)).toBeInTheDocument();
      expect(screen.getByText(/drop your print here/i)).toBeInTheDocument();
      expect(screen.getByText(/any shape, kept whole/i)).toBeInTheDocument();
      expect(container.textContent).not.toMatch(/embroider|hoop/i);
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('uses a native button as the keyboard/AT upload control (no nested interactive)', () => {
    render(<Landing />);
    const btn = screen.getByRole('button', { name: /choose file/i });
    expect(btn.tagName).toBe('BUTTON');
  });

  it('provides a file input scoped to the accepted image types', () => {
    const { container } = render(<Landing />);
    const input = container.querySelector('input[type="file"]');
    expect(input).not.toBeNull();
    expect(input!.getAttribute('accept')).toContain('image/png');
  });
});

describe('landingProductType (?type in the link)', () => {
  it('accepts the types the kit can build, else embroidery', () => {
    expect(landingProductType('?type=embroidery')).toBe('embroidery');
    expect(landingProductType('')).toBe('embroidery');
    expect(landingProductType('?type=wall-art')).toBe('wall-art');
    expect(landingProductType('?type=nonsense')).toBe('embroidery');
  });
});

describe('landingVibe (?vibe in the link)', () => {
  it('keeps a known vibe and otherwise preselects Japandi', () => {
    expect(landingVibe('?type=wall-art&vibe=dark-academia')).toBe('dark-academia');
    expect(landingVibe('?type=wall-art')).toBe('japandi');
    expect(landingVibe('?vibe=boho')).toBe('japandi');
  });
});
