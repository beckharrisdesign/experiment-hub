// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { placeCaption, captionsPass } from '../../public/super/components/captions.js';

/**
 * Image-caption placement markers (components/captions.js, site.css §15).
 * Markup is what Super renders for a Notion image with a caption (2026-12-03).
 */
function image(caption: string) {
  document.body.innerHTML =
    `<main><div class="notion-image align-start page-width"><span style="display: contents;">` +
    `<img alt="${caption}" src="https://assets.super.so/x.png"></span>` +
    `<figcaption class="notion-caption notion-semantic-string">${caption}</figcaption></div></main>`;
  return document.querySelector('figcaption')!;
}

describe('caption markers', () => {
  it('[middle] moves the caption to the middle third and leaves the text clean', () => {
    const cap = image('[middle] One set of principles.');
    captionsPass(document);
    expect(cap.classList.contains('bhd-caption--middle')).toBe(true);
    expect(cap.textContent).toBe('One set of principles.');
    expect(document.querySelector('img')!.getAttribute('alt')).toBe('One set of principles.');
  });

  it('[right] is case-insensitive', () => {
    const cap = image('[Right] Verified releases.');
    placeCaption(cap);
    expect(cap.className).toContain('bhd-caption--right');
    expect(cap.textContent).toBe('Verified releases.');
  });

  it('no marker (or [left]) means the left third: no class', () => {
    const cap = image('Plain caption.');
    expect(placeCaption(cap)).toBeNull();
    expect(cap.className).toBe('notion-caption notion-semantic-string');
    const left = image('[left] Left.');
    placeCaption(left);
    expect(left.textContent).toBe('Left.');
    expect(left.className).not.toContain('bhd-caption--');
  });

  it('finds the marker inside formatting and is idempotent', () => {
    const cap = image('<strong>[middle] Bold</strong> rest');
    captionsPass(document);
    const once = document.body.innerHTML;
    captionsPass(document);
    expect(document.body.innerHTML).toBe(once);
    expect(cap.textContent).toBe('Bold rest');
    expect(cap.classList.contains('bhd-caption--middle')).toBe(true);
  });

  it('only a leading marker counts', () => {
    const cap = image('See the [right] panel.');
    expect(placeCaption(cap)).toBeNull();
    expect(cap.textContent).toBe('See the [right] panel.');
  });
});
