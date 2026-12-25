/** How long a battery takes to fill at home. The car pages and Compare both use this, so they always agree. */

/** From empty, with a tenth lost on the way. */
export const chargeHours = (kwh: number, kw: number) => (kwh * 1.1) / kw;
/** Half hours up to ten hours, whole hours after that. */
export const roundHours = (h: number) => (h < 1 ? h : h < 10 ? Math.round(h * 2) / 2 : Math.round(h));
export const hoursText = (h: number): [string, string] => (h < 1 ? [String(Math.round((h * 60) / 5) * 5), 'min'] : [String(roundHours(h)), h < 1.25 ? 'hour' : 'hours']);
