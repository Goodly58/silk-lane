/** Which part of the site helps with the subject of an article, and the colour each group of articles has. */
import { PAINT, type Paint } from '@/lib/paint';

export const GROUP_PAINT: Record<string, Paint> = { 'Before you buy': PAINT.leaf, Money: PAINT.sand, 'Electric and hybrid': PAINT.sky, 'After you buy': PAINT.clay };
export interface Tool { path: string; title: string; text: string }
const T = {
  price: { path: '/price-check/', title: 'Check a dealer’s price', text: 'Type in a quote. We compare it with the list price and with used car ads.' },
  costs: { path: '/costs/', title: 'Work out your own costs', text: 'Put in your km, your charger and your years, and see the cost each month.' },
  find: { path: '/find/', title: 'Find my car', text: 'A few questions, then your best three.' },
  compare: { path: '/compare/', title: 'Compare up to four cars', text: 'Size, price, warranty and brand, side by side.' },
} satisfies Record<string, Tool>;
export const TOOLS: Record<string, Tool[]> = {
  'which-power': [T.find, { ...T.costs, title: 'Compare the running costs' }],
  'new-or-nearly-new': [T.price],
  imports: [{ path: '/brands/', title: 'See the official dealers', text: 'Who sells and repairs each brand in the UAE.' }, T.price],
  warranty: [{ path: '/brands/?sort=warranty', title: 'Longest warranties first', text: 'All the brands, sorted by the years on the whole car.' }],
  'high-mileage': [{ ...T.costs, text: 'Set your own km a year and see what each car costs.' }],
  space: [{ ...T.compare, text: 'See the sizes and the boots of up to four cars side by side.' }],
  'seven-seats': [{ path: '/cars/?seats=6,7,8', title: 'Cars with six seats or more', text: 'Every one of them, with prices and scores.' }, T.compare],
  software: [{ path: '/cars/?phone=1', title: 'Cars with CarPlay or Android Auto', text: 'Only the ones where we could confirm it.' }],
  'brand-risk': [{ path: '/brands/', title: 'How strong is your brand?', text: 'Our estimate for every brand, with the reasons.' }],
  'test-drive': [{ path: '/cars/?saved=1', title: 'Your saved cars', text: 'Take the list with you, and tick the routine off for each car.' }, T.compare],
  'talk-to-the-dealer': [T.price, { ...T.costs, title: 'Add up the on-the-road price', text: 'VAT, plates, registration and insurance in one total.' }],
  'on-the-road': [{ ...T.costs, title: 'Add up your own total', text: 'VAT, plates, registration and insurance for the car you want.' }, T.price],
  insurance: [{ ...T.costs, text: 'Change the insurance rate to your own quote and see what it does.' }],
  'running-costs': [T.costs],
  'service-contract': [T.costs],
  resale: [{ path: '/brands/?sort=resale', title: 'Best resale first', text: 'All the brands, sorted by how well their cars hold their value.' }, T.price],
  charging: [{ path: '/cars/?fuel=electric&fast=1', title: 'Electric cars that charge fast', text: 'Every one of them, with prices and scores.' }, T.costs],
  'real-range': [{ path: '/cars/?fuel=electric&range=400', title: 'Electric cars that go 400 km', text: 'By our own summer figure, after the correction in this article.' }],
  'summer-heat': [{ path: '/cars/?fuel=electric', title: 'All the electric cars', text: 'With the range we expect in a UAE summer.' }],
};
export const FALLBACK: Tool[] = [T.find, T.compare];
