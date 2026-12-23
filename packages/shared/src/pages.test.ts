import { describe, expect, it } from 'vitest';
import { PALETTES, TEMPLATES, pageFromTemplate, pageImageIds, pageSpecSchema, publishProblem, youtubeId, type TemplateId } from './index';

const ids = Object.keys(TEMPLATES) as TemplateId[];

function contrastWithWhite(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

describe('templates', () => {
  it.each(ids.flatMap((id) => (['home', 'product'] as const).flatMap((kind) => (['en', 'bn'] as const).map((l) => [id, kind, l] as const))))(
    '%s %s page in %s is valid and ready to publish',
    (id, kind, language) => {
      const spec = pageFromTemplate(id, kind, language);
      expect(pageSpecSchema.parse(spec)).toEqual(spec);
      expect(publishProblem(kind, spec)).toBeNull();
    },
  );
});

describe('themes', () => {
  it.each(Object.entries(PALETTES))('%s keeps white text readable', (_, p) => {
    expect(contrastWithWhite(p.accent)).toBeGreaterThan(4.5);
    expect(contrastWithWhite(p.dark)).toBeGreaterThan(4.5);
  });
});

describe('page rules', () => {
  const product = pageFromTemplate('launch', 'product', 'en');

  it('needs exactly one visible order section on a product page', () => {
    const hide = { ...product, sections: product.sections.map((s) => (s.type === 'order' ? { ...s, hidden: true } : s)) };
    expect(publishProblem('product', hide)).toMatch(/order section/);
    const two = { ...product, sections: [...product.sections, ...pageFromTemplate('simple', 'product', 'en').sections] };
    expect(publishProblem('product', two)).toMatch(/only one/);
    expect(publishProblem('home', product)).not.toBeNull();
  });

  it('rejects unknown sections and repeated ids', () => {
    expect(pageSpecSchema.safeParse({ ...product, sections: [{ id: 'x', type: 'html', variant: 'a', props: {} }] }).success).toBe(false);
    expect(pageSpecSchema.safeParse({ ...product, sections: [product.sections[0], product.sections[0]] }).success).toBe(false);
  });

  it('collects the images a page uses', () => {
    const spec = pageSpecSchema.parse({
      version: 1,
      theme: null,
      sections: [
        { id: 'a', type: 'hero', variant: 'split', props: { imageId: 'm1' } },
        { id: 'b', type: 'gallery', variant: 'grid', props: { imageIds: ['m1', 'm2'] } },
      ],
    });
    expect(pageImageIds(spec)).toEqual(['m1', 'm2']);
  });

  it('accepts only real YouTube links', () => {
    expect(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('https://youtu.be/dQw4w9WgXcQ?si=x')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('https://evil.example/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(youtubeId('javascript:alert(1)//youtu.be/dQw4w9WgXcQ')).toBeNull();
  });
});
