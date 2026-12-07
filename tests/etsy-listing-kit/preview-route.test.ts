import { describe, it, expect, vi, beforeEach } from 'vitest';

const { generatePack } = vi.hoisted(() => ({ generatePack: vi.fn() }));
vi.mock('@/lib/etsy-listing-kit/generator', () => ({ generatePack }));

import { POST } from '@/app/etsy-listing-kit/api/preview/route';

function req(fd: FormData) {
  return { formData: async () => fd } as never;
}
function pngFd(type: string | null = 'embroidery', vibe?: string) {
  const fd = new FormData();
  if (type !== null) fd.append('type', type);
  if (vibe !== undefined) fd.append('vibe', vibe);
  fd.append('design', new File([new Uint8Array([1, 2, 3])], 'd.png', { type: 'image/png' }));
  return fd;
}

beforeEach(() => {
  generatePack.mockReset().mockResolvedValue([
    { id: 'flat', label: 'Flat render', clean: Buffer.from('c'), watermarked: Buffer.from('wm') },
    { id: 'framed', label: 'Framed mockup', clean: Buffer.from('c'), watermarked: Buffer.from('wm2') },
  ]);
});

describe('POST /etsy-listing-kit/api/preview', () => {
  it('returns watermarked data URLs (never the clean images)', async () => {
    const res = await POST(req(pngFd()));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.previews).toHaveLength(2);
    expect(json.previews[0]).toMatchObject({ id: 'flat', label: 'Flat render' });
    expect(json.previews[0].dataUrl).toMatch(/^data:image\/jpeg;base64,/);
    // watermarked 'wm' base64 present; clean 'c' must NOT be exposed
    expect(json.previews[0].dataUrl).toContain(Buffer.from('wm').toString('base64'));
    expect(generatePack).toHaveBeenCalledWith(expect.any(Buffer), 'embroidery', { vibe: null });
  });

  // elk-wall-art-pack: "A wall-art seller picks a vibe"
  it('builds a wall-art preview in the chosen vibe', async () => {
    const res = await POST(req(pngFd('wall-art', 'dark-academia')));
    expect(res.status).toBe(200);
    expect(generatePack).toHaveBeenCalledWith(expect.any(Buffer), 'wall-art', { vibe: 'dark-academia' });
  });

  it.each([
    ['no vibe', undefined],
    ['an unknown vibe', 'boho'],
  ])('refuses wall art with %s (400) without generating', async (_label, vibe) => {
    const res = await POST(req(pngFd('wall-art', vibe)));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/room style/i);
    expect(generatePack).not.toHaveBeenCalled();
  });

  it('ignores a vibe sent with embroidery', async () => {
    await POST(req(pngFd('embroidery', 'japandi')));
    expect(generatePack).toHaveBeenCalledWith(expect.any(Buffer), 'embroidery', { vibe: null });
  });

  // elk-wall-art-pack: "Unknown type is refused"
  it.each([
    ['missing', null],
    ['unknown', 'canvas'],
  ])('refuses a %s type (400) without generating', async (_label, type) => {
    const res = await POST(req(pngFd(type)));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBeTruthy();
    expect(generatePack).not.toHaveBeenCalled();
  });

  it('rejects unsupported types (415) without generating', async () => {
    const fd = new FormData();
    fd.append('type', 'embroidery');
    fd.append('design', new File(['x'], 'a.gif2', { type: 'image/tiff' }));
    const res = await POST(req(fd));
    expect(res.status).toBe(415);
    expect(generatePack).not.toHaveBeenCalled();
  });

  it('rejects a missing file (400)', async () => {
    const fd = new FormData();
    fd.append('type', 'embroidery');
    const res = await POST(req(fd));
    expect(res.status).toBe(400);
  });

  it('returns 422 when generation throws', async () => {
    generatePack.mockRejectedValue(new Error('bad image'));
    const res = await POST(req(pngFd()));
    expect(res.status).toBe(422);
  });

  // A failed preview used to leave no server trace (burst 3, 2026-12-05).
  describe('logs every refusal', () => {
    it('a generator failure is an error line with the type, vibe and file, never its name', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      generatePack.mockRejectedValue(new Error('bad image'));
      await POST(req(pngFd('wall-art', 'japandi')));
      expect(error).toHaveBeenCalledWith(
        expect.stringMatching(/^\[elk preview\] 422 .*bad image/),
        { type: 'wall-art', vibe: 'japandi', file_type: 'image/png', file_size_mb: 0 },
        expect.any(Error),
      );
      expect(JSON.stringify(error.mock.calls[0][1])).not.toContain('d.png');
      error.mockRestore();
    });

    it('a bad request is a warning line', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      await POST(req(pngFd('wall-art')));
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/^\[elk preview\] 400 /), { type: 'wall-art', vibe: null });
      warn.mockRestore();
    });

    it('a good preview logs nothing', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      await POST(req(pngFd()));
      expect(warn).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
      warn.mockRestore(); error.mockRestore();
    });
  });
});
