/**
 * elk-wall-art-pack 3.13 (Figma 02.2, frames 31:3 and 31:46): the seller says
 * what they're selling before the upload opens; wall art adds a room style.
 * Both are native radio groups, a link can preselect them, and changing either
 * after a preview rebuilds it from the file already held (outcomes 1.3, 1.4,
 * 1.5, 1.13).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import Landing from '@/app/etsy-listing-kit/page';
import { CHOOSE_TYPE_FIRST, SMALL_FILE_WARNING, isSmallPrint } from '@/lib/etsy-listing-kit/upload';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const PREVIEWS = {
  previews: Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, label: `Image ${i + 1}`, dataUrl: 'data:image/jpeg;base64,x' })),
};

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  URL.createObjectURL = vi.fn(() => 'blob:thumb');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

const png = (name = 'print.png') => new File([new Uint8Array([1])], name, { type: 'image/png' });
const fileInput = (c: HTMLElement) => c.querySelector('input[type="file"]') as HTMLInputElement;
const typeGroup = () => screen.getByRole('group', { name: /what are you selling/i });
const vibeGroup = () => screen.queryByRole('group', { name: /room style for your photos/i });

/** Every preview request's form, in order; each replies with six images. */
function recordPreviews() {
  const forms: FormData[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: { body: FormData }) => {
    forms.push(init.body);
    return { ok: true, json: async () => PREVIEWS };
  }));
  return forms;
}

async function previewWith(c: HTMLElement) {
  fireEvent.change(fileInput(c), { target: { files: [png()] } });
  fireEvent.click(screen.getByRole('button', { name: /preview my 6 listing images/i }));
  await screen.findByRole('heading', { name: /here.s your set/i });
}

describe('type picker', () => {
  it('offers wall art then embroidery, with nothing chosen and the upload off', () => {
    const { container } = render(<Landing />);
    const radios = within(typeGroup()).getAllByRole('radio');
    expect(radios.map((r) => r.getAttribute('value'))).toEqual(['wall-art', 'embroidery']);
    expect(radios.every((r) => !(r as HTMLInputElement).checked)).toBe(true);
    expect(screen.getByRole('button', { name: /choose file/i })).toBeDisabled();
    expect(fileInput(container)).toBeDisabled();
    expect(vibeGroup()).toBeNull();
  });

  it('turns the upload on once a type is chosen', () => {
    const { container } = render(<Landing />);
    fireEvent.click(screen.getByRole('radio', { name: /embroidery/i }));
    expect(screen.getByRole('button', { name: /choose file/i })).toBeEnabled();
    expect(fileInput(container)).toBeEnabled();
    expect(screen.getByText(/drop your embroidery design here/i)).toBeInTheDocument();
  });

  it('refuses a pasted or dropped file until a type is chosen', () => {
    const { container } = render(<Landing />);
    const main = container.querySelector('main')!;
    fireEvent.paste(main, { clipboardData: { items: [{ type: 'image/png', getAsFile: () => png() }] } });
    expect(screen.getByRole('alert')).toHaveTextContent(CHOOSE_TYPE_FIRST);
    expect(screen.queryByRole('button', { name: /preview my 6/i })).toBeNull();
  });

  it('is one native radio group, so the browser gives it one tab stop and arrow keys', () => {
    render(<Landing />);
    const group = typeGroup();
    expect(group.tagName).toBe('FIELDSET');
    const radios = within(group).getAllByRole('radio') as HTMLInputElement[];
    expect(radios.every((r) => r.type === 'radio' && r.name === 'product-type')).toBe(true);
    fireEvent.click(radios[1]);
    expect(radios[1]).toBeChecked();
    expect(radios[0]).not.toBeChecked();
  });

  it.each([
    ['wall-art', /wall art & printables/i],
    ['embroidery', /embroidery/i],
  ])('preselects %s from the link', async (type, name) => {
    window.history.replaceState(null, '', `/etsy-listing-kit?type=${type}`);
    render(<Landing />);
    await waitFor(() => expect(screen.getByRole('radio', { name })).toBeChecked());
    expect(screen.getByRole('button', { name: /choose file/i })).toBeEnabled();
  });

  it('rebuilds the preview in the new type from the held file', async () => {
    const forms = recordPreviews();
    const { container } = render(<Landing />);
    fireEvent.click(screen.getByRole('radio', { name: /embroidery/i }));
    await previewWith(container);
    fireEvent.click(screen.getByRole('radio', { name: /wall art & printables/i }));
    await waitFor(() => expect(forms).toHaveLength(2));
    expect(forms[0].get('type')).toBe('embroidery');
    expect(forms[1].get('type')).toBe('wall-art');
    expect(forms[1].get('vibe')).toBe('japandi');
    expect((forms[1].get('design') as File).name).toBe('print.png');
    await screen.findByRole('heading', { name: /here.s your set/i });
  });
});

describe('vibe picker', () => {
  it('appears only for wall art, with Japandi chosen and a thumbnail per room', () => {
    render(<Landing />);
    fireEvent.click(screen.getByRole('radio', { name: /wall art & printables/i }));
    const group = vibeGroup()!;
    const radios = within(group).getAllByRole('radio');
    expect(radios.map((r) => r.getAttribute('value'))).toEqual(['japandi', 'dark-academia', 'woodsy-apothecary']);
    expect(within(group).getByRole('radio', { name: /japandi/i })).toBeChecked();
    expect(group.querySelectorAll('img[src^="/etsy-listing-kit/vibes/"]')).toHaveLength(3);
    expect(screen.getByText(/change it any time/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /embroidery/i }));
    expect(vibeGroup()).toBeNull();
  });

  it('preselects the vibe a link names', async () => {
    window.history.replaceState(null, '', '/etsy-listing-kit?type=wall-art&vibe=woodsy-apothecary');
    render(<Landing />);
    await waitFor(() => expect(screen.getByRole('radio', { name: /woodsy apothecary/i })).toBeChecked());
  });

  it('rebuilds the preview in the new room', async () => {
    const forms = recordPreviews();
    const { container } = render(<Landing />);
    fireEvent.click(screen.getByRole('radio', { name: /wall art & printables/i }));
    await previewWith(container);
    fireEvent.click(screen.getByRole('radio', { name: /dark academia/i }));
    await waitFor(() => expect(forms).toHaveLength(2));
    expect(forms.map((f) => f.get('vibe'))).toEqual(['japandi', 'dark-academia']);
  });

  it('keeps only the latest room when switches outrun the replies', async () => {
    const replies: ((v: unknown) => void)[] = [];
    const forms: FormData[] = [];
    vi.stubGlobal('fetch', vi.fn((_u: string, init: { body: FormData }) => {
      forms.push(init.body);
      return new Promise((r) => replies.push(r));
    }));
    const { container } = render(<Landing />);
    fireEvent.click(screen.getByRole('radio', { name: /wall art & printables/i }));
    fireEvent.change(fileInput(container), { target: { files: [png()] } });
    fireEvent.click(screen.getByRole('button', { name: /preview my 6 listing images/i }));
    await waitFor(() => expect(replies).toHaveLength(1));
    fireEvent.click(screen.getByRole('radio', { name: /dark academia/i }));
    await waitFor(() => expect(replies).toHaveLength(2));

    const stale = { previews: PREVIEWS.previews.map((p) => ({ ...p, label: `Old ${p.label}` })) };
    replies[0]({ ok: true, json: async () => stale });
    replies[1]({ ok: true, json: async () => PREVIEWS });
    await screen.findByRole('heading', { name: /here.s your set/i });
    expect(screen.queryByText(/old image/i)).toBeNull();
    expect(forms[1].get('vibe')).toBe('dark-academia');
  });
});

describe('small-file warning', () => {
  function loadThumb(c: HTMLElement, width: number, height: number) {
    const img = c.querySelector('img[src="blob:thumb"]') as HTMLImageElement;
    Object.defineProperty(img, 'naturalWidth', { value: width, configurable: true });
    Object.defineProperty(img, 'naturalHeight', { value: height, configurable: true });
    fireEvent.load(img);
  }

  it('warns about a wall-art print under 2000px on its long side', () => {
    const { container } = render(<Landing />);
    fireEvent.click(screen.getByRole('radio', { name: /wall art & printables/i }));
    fireEvent.change(fileInput(container), { target: { files: [png()] } });
    loadThumb(container, 1200, 1800);
    expect(screen.getByText(SMALL_FILE_WARNING)).toBeInTheDocument();
  });

  it('stays quiet at 2000px, and for embroidery', () => {
    const { container } = render(<Landing />);
    fireEvent.click(screen.getByRole('radio', { name: /wall art & printables/i }));
    fireEvent.change(fileInput(container), { target: { files: [png()] } });
    loadThumb(container, 1333, 2000);
    expect(screen.queryByText(SMALL_FILE_WARNING)).toBeNull();

    loadThumb(container, 800, 800);
    expect(screen.getByText(SMALL_FILE_WARNING)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /embroidery/i }));
    expect(screen.queryByText(SMALL_FILE_WARNING)).toBeNull();
  });

  it('never flags an SVG, which scales', () => {
    expect(isSmallPrint('image/svg+xml', { width: 300, height: 300 })).toBe(false);
    expect(isSmallPrint('image/jpeg', { width: 1999, height: 1000 })).toBe(true);
    expect(isSmallPrint('image/jpeg', { width: 2000, height: 1000 })).toBe(false);
  });
});
