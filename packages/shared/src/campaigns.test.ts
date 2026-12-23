import { describe, expect, it } from 'vitest';
import { CAMPAIGN_KINDS, CAMPAIGN_TEXT, STOP_BUTTON, campaignMessage, createCampaignSchema, inCampaignHours, isStop } from './index';

const base = { requestId: '7b1c1a52-3f0e-4a52-9b0e-0f5d2f6a1c11', kind: 'offer', text: '20% off all sarees until Friday!', audience: { who: 'all' } };

describe('campaigns', () => {
  it('tells every buyer how to stop, in texts Meta accepts', () => {
    for (const kind of CAMPAIGN_KINDS) {
      for (const language of ['bn', 'en'] as const) {
        const text = CAMPAIGN_TEXT[kind][language];
        expect(text).toMatch(language === 'bn' ? /"বন্ধ" লিখুন/ : /STOP/);
        expect(text).not.toMatch(/^\{\{|\}\}$/);
        expect([1, 2, 3, 4].every((n) => text.includes(`{{${n}}}`))).toBe(true);
        expect(campaignMessage(kind, language, ['a', 'b', 'c', 'd'])).not.toContain('{{');
        // Meta allows 25 characters on a button.
        expect(STOP_BUTTON[language].length).toBeLessThanOrEqual(25);
      }
    }
  });
  it('understands stop, and only stop', () => {
    expect(['STOP', ' stop. ', 'বন্ধ', 'Stop offers', 'অফার বন্ধ করুন'].every(isStop)).toBe(true);
    expect(['stop kore dilam keno?', 'দোকান কি বন্ধ?', 'ok'].some(isStop)).toBe(false);
  });
  it('sends only by day in Dhaka', () => {
    expect(inCampaignHours(new Date('2026-12-23T03:00:00Z'))).toBe(true); // 9:00
    expect(inCampaignHours(new Date('2026-12-23T14:59:00Z'))).toBe(true); // 20:59
    expect(inCampaignHours(new Date('2026-12-23T15:00:00Z'))).toBe(false); // 21:00
    expect(inCampaignHours(new Date('2026-12-23T02:59:00Z'))).toBe(false);
  });
  it('checks what the seller filled in', () => {
    expect(createCampaignSchema.parse(base).text).toBe('20% off all sarees until Friday');
    expect(createCampaignSchema.safeParse({ ...base, text: 'see www.x.com now' }).success).toBe(false);
    expect(createCampaignSchema.safeParse({ ...base, kind: 'new' }).success).toBe(false);
    expect(createCampaignSchema.safeParse({ ...base, audience: { who: 'product' } }).success).toBe(false);
  });
});
