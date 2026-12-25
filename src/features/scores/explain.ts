/** How each of the twelve parts is measured, in words. Keep this in step with fixedParts, rangePart and pricePart in src/lib/engine.ts. */
import type { Criterion } from '@/lib/types';

export interface How { text: string[]; scale?: [string, string][]; unknown: string }
export const HOW: Record<Criterion, How> = {
  brand: {
    text: ['Most of it (72%) is our estimate of the risk that the brand leaves the UAE, in five steps. We look at profit or loss, sales, who owns the brand and who sells it here.', 'The rest (28%) is the number of service centres. It starts at 2, and each centre adds 1.3, up to 10.'],
    scale: [['Very low risk', '10'], ['Low', '8.2'], ['Medium', '6'], ['High', '3.6'], ['Very high', '1.5']],
    unknown: 'If the number of service centres is not published, that part gets 4.5.',
  },
  price: {
    text: ['We compare the price with your budget. A car at 40% of your budget or less gets 10. A car that takes the whole budget gets 3.', 'If you set no limit, the cheapest car that fits gets 10 and the most expensive gets 0.'],
    unknown: 'A car without a published price gets 4.',
  },
  safety: {
    text: ['We use the stars from the newest crash test we could find. Euro NCAP and ANCAP (Australia) test harder than the others, so their stars are worth more.'],
    scale: [['Euro NCAP or ANCAP, 5 stars', '10'], ['The same, tested before 2022', '9.2'], ['Euro NCAP or ANCAP, 4 stars', '7'], ['Euro NCAP or ANCAP, 3 stars or fewer', '4'], ['Other tests, such as C-NCAP, 5 stars', '7.6'], ['Other tests, 4 stars', '5.5'], ['Other tests, 3 stars or fewer', '3']],
    unknown: 'A car that nobody has tested gets 4.5. That is a little more than a bad result, and much less than a good one.',
  },
  resale: {
    text: ['We read used car ads in the UAE and compare them with the price when new. Then we give the brand a score by hand. Every car of a brand gets the same one, so check your exact model too.', 'These scores are cautious, and most of them are below the middle.'],
    unknown: 'A brand with too few used cars to judge usually gets between 3 and 4.5.',
  },
  reliability: {
    text: ['We look at owner surveys, recalls, long tests and what owners in the UAE write. This is also a score by hand for the whole brand.', 'Most of these brands are young here, so most scores sit close to the middle.'],
    unknown: 'A brand without independent data gets 5.',
  },
  warranty: {
    text: ['The years on the whole car count most, up to 5.5 points. The km limit adds up to 1.5, and the battery cover about 3. A long cover that is only for the engine does not count.'],
    scale: [['10 years on the whole car', '5.5 points'], ['7 years', '4.4'], ['6 years', '3.6'], ['5 years', '2.6'], ['4 years', '1.2']],
    unknown: 'If the years are not published, the car gets 2 of the 5.5 points. A petrol car has no large battery, so it gets 2 points for that part.',
  },
  range: {
    text: ['Electric cars: 200 km in summer gets nothing, 500 km gets 8 points. Fast charging adds up to 2. It costs points if you have no charger at home, or drive long trips often in a car with a short range.', 'Plug-in hybrids and range extenders: up to 5 points for the electric range, up to 4 for the range with a full tank, and a little for fast charging. The electric part counts half if you cannot charge at home. They get 1.5 extra if you drive long trips often.', 'Petrol cars and hybrids: 2 points at 500 km on a tank, 8 points at 900 km.'],
    unknown: 'An electric car without a published range gets 3.5 for it. A petrol car without a published fuel use gets 5.',
  },
  software: {
    text: ['CarPlay gives up to 3 points, updates over the air in the UAE up to 3, Android Auto up to 2, Arabic menus 1.2 and a phone app 0.8. CarPlay and Android Auto without a cable count more than with one.'],
    unknown: 'What we could not confirm gets about a third of its points.',
  },
  space: {
    text: ['The distance between the wheels says most about the cabin, so it gives up to 5 points (from 2.60 to 3.20 m). The boot gives up to 2.5 (at 600 litres or more), the length up to 1.5 and the height up to 1.', 'The number of seats is a filter and not a score.'],
    unknown: 'A boot that is not published gets 1.2 of its 2.5 points.',
  },
  tech: {
    text: ['Almost one point for each of twelve things: head-up display, massage seats, cooled seats, air suspension, 360 degree camera, highway assist, lidar, fridge, rear screen, panoramic roof, heat pump and a power outlet from the battery. One more for a better sound system.', 'Something you pay extra for counts half.'],
    unknown: 'Something we could not confirm counts a quarter.',
  },
  perf: {
    text: ['Mostly the time from 0 to 100 km/h: 10 seconds gets nothing, 3 seconds gets 8 points. Power adds up to 2, at 600 hp.'],
    unknown: 'If only the power is published, we use that. If nothing is, the car gets 5.',
  },
  offroad: {
    text: ['Four-wheel drive gives 3 points, height above the ground up to 3 (at 240 mm), a locking differential 2, off-road modes 1, and a real off-roader or pickup body 1.', 'It counts for nothing until you tell us that you drive on sand or rough tracks.'],
    unknown: 'If the height is not published, a car gets 0.5 for it, or 2 if it has an off-roader body.',
  },
};
