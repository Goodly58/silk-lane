import { describe, expect, it } from 'vitest';
import { readMoney } from '@/components/Inputs';

describe('the price box', () => {
  it.each([
    ['157900', 157900], ['157,900', 157900], ['157.900', 157900], ['157900.50', 157900], ['157,900.5', 157900], ['AED 157,900.00', 157900], ['Dhs. 157,900', 157900],
    ['157k', 157000], ['93 K', 93000], ['١٥٧٩٠٠', 157900], ['١٥٧٬٩٠٠', 157900], ['۱۵۷۹۰۰', 157900], ['', null], ['call us', null],
  ])('reads %s', (text, value) => expect(readMoney(text).value).toBe(value));

  it('keeps the fils on screen while they are typed, and never adds them to the price', () => {
    let shown = '';
    for (const key of '157900.75') { const got = readMoney(shown + key); shown = `${got.value?.toLocaleString('en-US')}${got.rest}`; }
    expect(shown).toBe('157,900.75');
    expect(readMoney(shown).value).toBe(157900);
  });
});
