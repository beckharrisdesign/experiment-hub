/**
 * elk-listing-copilot 3.6 and 3.7: the intake card (Figma 02.1, frames 6:2,
 * 6:71, 6:142, 6:155), its chips, its failure states and its events.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import { KEYCHAIN_READING } from '@/lib/etsy-listing-kit/intake-fixtures';

const h = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock('@/lib/etsy-listing-kit/analytics', () => ({ track: h.track }));
vi.mock('@/lib/etsy-listing-kit/intake-upload', () => ({ preparePhoto: async (f: File) => f }));

import CopilotPage from '@/app/etsy-listing-kit/copilot/page';

const ID = '00000000-0000-4000-8000-000000000001';
const fetchMock = vi.fn();

beforeEach(() => {
  h.track.mockReset();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  globalThis.URL.createObjectURL = vi.fn(() => 'blob:photo');
  globalThis.URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

const at = (search: string) => window.history.replaceState(null, '', `/etsy-listing-kit/copilot${search}`);
const chip = (name: RegExp) => screen.getByRole('button', { name });
const reply = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

async function upload(count = 3) {
  const files = Array.from({ length: count }, (_, i) => new File(['x'], `p${i}.jpg`, { type: 'image/jpeg' }));
  const input = document.querySelector('input[type=file]') as HTMLInputElement;
  fireEvent.change(input, { target: { files } });
}

describe('Seller is told an AI reads the photos', () => {
  it('says so on the upload step', () => {
    render(<CopilotPage />);
    expect(screen.getByRole('heading', { level: 1, name: /show me what you.re listing/i })).toBeInTheDocument();
    expect(screen.getByText('Your photos are read by an AI model and deleted after 30 days.')).toBeInTheDocument();
  });
});

describe('Seller sees the reading', () => {
  it('shows the numbered strip, the sentence, Is that right?, seven chips, the buttons and the why-line', async () => {
    at('?fixture=reading');
    render(<CopilotPage />);
    const strip = await screen.findByRole('list', { name: 'Your photos' });
    expect(within(strip).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Photo 1', 'Photo 2', 'Photo 3']);
    expect(screen.getByText(KEYCHAIN_READING.summary)).toBeInTheDocument();
    expect(screen.getByText('Is that right?')).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'What I read' })).getAllByRole('listitem')).toHaveLength(7);
    expect(screen.getByRole('button', { name: 'Looks right' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fix something' })).toBeInTheDocument();
    expect(screen.getByText('So you can check my reading before I write anything.')).toBeInTheDocument();
    expect(h.track).toHaveBeenCalledWith('copilot_reading_shown', expect.objectContaining({ intake_id: 'none' }));
  });
});

describe('Confidence shows on each chip', () => {
  it('marks medium, low and approx_size "check this" in text; high plain; null as Add', async () => {
    at('?fixture=reading');
    render(<CopilotPage />);
    await screen.findByText('Is that right?');
    const checked = [...document.querySelectorAll('[data-check="true"]')].map((b) => b.getAttribute('data-key'));
    expect(checked).toEqual(['materials', 'approx_size', 'style']);
    expect(within(chip(/^Materials:/)).getByText('check this')).toBeInTheDocument();
    expect(within(chip(/^Product type:/)).queryByText('check this')).toBeNull();
    expect(within(chip(/^Visible text:/)).getByText('+ Add')).toBeInTheDocument();
  });

  it('marks every chip when the switch is on', async () => {
    at('?fixture=check-all');
    render(<CopilotPage />);
    await screen.findByText('Is that right?');
    expect(document.querySelectorAll('[data-check="true"]')).toHaveLength(6); // all but the empty Add chip
  });
});

describe('Unclear items and photo issues are placed', () => {
  it('puts a field’s item on its evidence line, the rest on one line, and the photo issue under the strip', async () => {
    at('?fixture=reading');
    render(<CopilotPage />);
    await screen.findByText('Is that right?');
    expect(chip(/^Materials:/)).toHaveAccessibleDescription('medium · glossy clear edge catches light · whether the ring is silver or steel');
    expect(screen.getByText('I couldn’t tell: whether it comes with packaging.')).toBeInTheDocument();
    expect(screen.getByText('Photo 3 is dark.')).toBeInTheDocument();
  });
});

describe('Each chip has an accessible name', () => {
  it('reads field, value, confidence and check this, with the evidence as description', async () => {
    at('?fixture=reading');
    render(<CopilotPage />);
    await screen.findByText('Is that right?');
    expect(chip(/^Materials:/)).toHaveAccessibleName('Materials: Acrylic, medium confidence, check this');
    expect(chip(/^Product type:/)).toHaveAccessibleName('Product type: Keychain, high confidence');
    expect(chip(/^Product type:/)).toHaveAccessibleDescription('high · split ring and clasp visible');
  });
});

describe('Fix something and editing in place', () => {
  it('Fix something focuses the first check, ready to edit, with no separate mode', async () => {
    at('?fixture=reading');
    render(<CopilotPage />);
    await screen.findByText('Is that right?');
    fireEvent.click(screen.getByRole('button', { name: 'Fix something' }));
    const input = await screen.findByRole('textbox', { name: 'materials' });
    expect(input).toHaveFocus();
    expect(input).toHaveValue('Acrylic');
    expect(screen.getByRole('button', { name: 'Looks right' })).toBeInTheDocument();
    expect(h.track).toHaveBeenCalledWith('copilot_fix_something', expect.any(Object));
  });

  it('an edited chip loses its check and the sentence becomes my first reading', async () => {
    at('?fixture=reading');
    render(<CopilotPage />);
    await screen.findByText('Is that right?');
    fireEvent.click(chip(/^Materials:/));
    const input = screen.getByRole('textbox', { name: 'materials' });
    fireEvent.change(input, { target: { value: 'Resin' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(chip(/^Materials:/)).toHaveAccessibleName('Materials: Resin, changed by you');
    expect(chip(/^Materials:/)).toHaveAccessibleDescription('you changed this · I read “Acrylic” (medium)');
    expect(screen.getByText('My first reading')).toBeInTheDocument();
    expect(h.track).toHaveBeenCalledWith('copilot_field_edited', expect.objectContaining({ field: 'materials' }));
  });

  it('Escape restores the value', async () => {
    at('?fixture=reading');
    render(<CopilotPage />);
    await screen.findByText('Is that right?');
    fireEvent.click(chip(/^Color:/));
    const input = screen.getByRole('textbox', { name: 'color' });
    fireEvent.change(input, { target: { value: 'Teal' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(chip(/^Color:/)).toHaveAccessibleName('Color: Orange, white, high confidence');
    expect(screen.queryByText('My first reading')).toBeNull();
  });
});

describe('Looks right saves every field', () => {
  it('sends the final values and shows the card as saved', async () => {
    fetchMock.mockImplementation((url: string) =>
      url.endsWith('/api/intake')
        ? reply({ intakeId: ID, reading: KEYCHAIN_READING, checkAll: false })
        : reply({ intakeId: ID }),
    );
    render(<CopilotPage />);
    await upload();
    await screen.findByText('Is that right?');
    fireEvent.click(chip(/^Materials:/));
    const input = screen.getByRole('textbox', { name: 'materials' });
    fireEvent.change(input, { target: { value: 'Resin' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: 'Looks right' }));
    expect(await screen.findByText('Your details are saved.', { selector: 'p:not([aria-live])' })).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe('/etsy-listing-kit/api/intake/confirm');
    const sent = JSON.parse(init.body);
    expect(sent).toMatchObject({ intakeId: ID, entry: 'reading' });
    expect(sent.values).toMatchObject({ materials: 'Resin', product_type: 'Keychain', visible_text: null });
    expect(h.track).toHaveBeenCalledWith('copilot_looks_right', { intake_id: ID });
  });
});

describe('A saved reading reopens', () => {
  it('shows the saved values at ?intake=<id>', async () => {
    at(`?intake=${ID}`);
    fetchMock.mockImplementation(() =>
      reply({
        intakeId: ID, status: 'ok', failureCode: null, reading: KEYCHAIN_READING, checkAll: false,
        confirmed: true, entry: 'reading', finalValues: { ...Object.fromEntries(KEYCHAIN_READING.fields.map((f) => [f.key, f.value])), materials: 'Resin' },
        photoCount: 3, photoUrls: [],
      }),
    );
    render(<CopilotPage />);
    await screen.findByText('Is that right?');
    expect(fetchMock).toHaveBeenCalledWith(`/etsy-listing-kit/api/intake/id/${ID}`);
    expect(chip(/^Materials:/)).toHaveAccessibleName('Materials: Resin, changed by you');
    expect(screen.getByText(/photos are deleted after 30 days/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Looks right' })).toBeNull();
  });
});

describe('Every failure ends at manual entry', () => {
  it('Photo can’t be used: the reason, an upload button and the form, no chips', async () => {
    at('?fixture=needs-new-photo');
    render(<CopilotPage />);
    expect(await screen.findByText('The photo is too blurry to see the product.', { selector: 'p:not([aria-live])' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Choose new photos' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Enter the details yourself' })).toBeInTheDocument();
    expect(screen.getAllByRole('textbox')).toHaveLength(7);
    expect(screen.queryByRole('list', { name: 'What I read' })).toBeNull();
    expect(h.track).toHaveBeenCalledWith('copilot_failure_shown', expect.objectContaining({ code: 'unusable_photo' }));
  });

  it('a broken reply shows a plain sentence, a retry and the form, and retry sends the photos again', async () => {
    fetchMock.mockImplementation(() => reply({ intakeId: ID, failure: { code: 'bad_shape', message: 'I couldn’t read your photos just now.' } }));
    render(<CopilotPage />);
    await upload(2);
    expect(await screen.findByText('I couldn’t read your photos just now.', { selector: 'p:not([aria-live])' })).toBeInTheDocument();
    expect(screen.queryByText('Is that right?')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect((fetchMock.mock.calls[1][1].body as FormData).getAll('photos')).toHaveLength(2);
  });

  it.each(['throttled', 'spend-cap'])('%s offers manual entry and no retry', async (name) => {
    at(`?fixture=${name}`);
    render(<CopilotPage />);
    await screen.findByRole('heading', { name: 'Enter the details yourself' });
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('Save details sends a manual entry', async () => {
    fetchMock.mockImplementation((url: string) =>
      url.endsWith('/api/intake')
        ? reply({ intakeId: ID, failure: { code: 'timeout', message: 'Reading your photos took too long.' } })
        : reply({ intakeId: ID }),
    );
    render(<CopilotPage />);
    await upload(1);
    fireEvent.change(await screen.findByRole('textbox', { name: 'Product type' }), { target: { value: 'Mug' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toMatchObject({ intakeId: ID, entry: 'manual', values: { product_type: 'Mug', color: null } });
  });

  it('refuses too many photos before sending', async () => {
    render(<CopilotPage />);
    await upload(11);
    expect(await screen.findByRole('alert')).toHaveTextContent('Use up to 10 photos.');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
