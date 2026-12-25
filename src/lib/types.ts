/** Raw records, as stored in data/. Unknown values are null, never guessed. */
export type Num = number | string | null | undefined;
export type Feature = boolean | string | null | undefined;

export interface RawPrice {
  from: Num;
  to?: Num;
  as_of?: string | null;
  /** true: includes 5% VAT, false: VAT comes on top, null: the source does not say */
  vat_incl?: boolean | null;
  source?: string | null;
  note?: string | null;
}
export interface RawRange { value: Num; cycle?: string | null }
export interface RawDims { l?: Num; w?: Num; h?: Num; wb?: Num }
export interface RawNcap {
  body?: string; stars?: Num; year?: Num; note?: string;
  /** one plain sentence about the car that was really tested, when it is not exactly the one sold here */
  tested?: string;
  /** the tested car was older, had another drive or more safety equipment, or only the seller says so: the stars count for less */
  other?: boolean;
}

export interface RawSpecs {
  powertrain?: string;
  /** set for a diesel engine when the name of the trim does not say so */
  diesel?: boolean;
  seats?: number[] | null;
  battery_kwh?: number[] | number | null;
  range_km?: RawRange | null;
  ev_range_km?: Num;
  ev_cycle?: string | null;
  total_range_km?: Num;
  total_cycle?: string | null;
  fuel_tank_l?: Num;
  fuel_l100?: Num;
  dc_kw?: Num;
  ac_kw?: Num;
  v800?: boolean | null;
  power_hp?: Num;
  torque_nm?: Num;
  accel_0_100?: Num;
  drive?: string | null;
  /** litres behind the back seats: behind the second row, with the third row folded, in a three-row car */
  boot_l?: Num;
  /** three-row cars only: litres left with every seat in use */
  boot_l_third?: Num;
  ground_mm?: Num;
  tow_kg?: Num;
  dims?: RawDims | null;
  ncap?: RawNcap | null;
  body?: string;
}
export interface RawTrim extends RawSpecs {
  name: string;
  price?: Num;
  /** null or missing: the same as for the car. 'unclear': the car's answer does not hold for this trim */
  vat_incl?: boolean | 'unclear' | null;
  price_source?: string | null;
  adds?: string[];
  f?: Record<string, Feature>;
  note?: string;
  /** figures the car has, but that are not known for this trim */
  unknown?: string[];
}
export interface RawCar extends RawSpecs {
  /** where this car differs from its brand: another dealer, no confirmed updates, a different risk */
  brand_uae?: (RawBrand['uae'] & { exit_risk?: Num }) | null;
  /** marks for resale and reliability of its own, when what we know about the brand is about other cars */
  calib?: RawBrand['calib'];
  id: string;
  brand: string;
  name: string;
  body: string;
  size: string;
  uae_status: string;
  uae_launch?: string | null;
  price_aed: RawPrice;
  frunk_l?: Num;
  f: Record<string, Feature>;
  /** our verdict in one or two plain sentences */
  summary?: string;
  /** what is good and not so good about it, as short plain phrases */
  good?: string[];
  bad?: string[];
  note?: string;
  sources: string[];
  /** where single numbers came from, by field name */
  refs?: Record<string, { url: string; note?: string }>;
  /** only when this model's cover differs from the brand's usual one */
  warranty?: Warranty;
  warranty_battery?: Warranty;
  url?: string | null;
  variants?: RawTrim[] | null;
  trims?: string[];
}
export interface Warranty {
  years?: Num;
  /** null when there is no limit (then "unlimited" is true) or when it is not published */
  km?: Num;
  unlimited?: boolean;
  text?: string;
  /** parts with a shorter cover */
  extra?: { label: string; years: number; km?: number | null }[];
  /** a long promise from the adverts that only covers some parts */
  headline?: { years: number; km?: number | null; covers: string; /** only for models whose name starts with this, after the brand */ only?: string };
}
export interface RawBrand {
  id: string;
  name: string;
  group?: string;
  ownership?: string;
  founded?: number;
  exit_risk?: Num;
  exit_risk_why?: string[];
  financial_health?: string[];
  resale_evidence?: string[];
  reliability_evidence?: string[];
  pros?: string[];
  cons?: string[];
  sources?: string[];
  global_sales_2025?: Num;
  sales_2026_ytd?: string;
  countries?: Num;
  markets_note?: string;
  uae: {
    distributor?: string;
    since?: string;
    showrooms?: Num;
    service_centres?: Num;
    emirates?: string[];
    warranty_vehicle?: Warranty;
    warranty_battery?: Warranty;
    service_plan?: string;
    roadside?: string;
    home_charger?: string;
    offers?: string;
    /** the last day of the offers, when the dealer names one */
    offers_until?: string;
    ota_updates?: string;
    ota_note?: string;
    carplay?: string;
    android_auto?: string;
    arabic_ui?: string;
    app?: string;
    website?: string;
  };
  calib?: {
    flagship?: string;
    group_short?: string;
    dealer_short?: string;
    resale?: Num;
    resale_why?: string;
    reliability?: Num;
    reliability_why?: string;
    bottom_line?: string;
  };
}

export type Powertrain = 'BEV' | 'EREV' | 'PHEV' | 'HEV' | 'ICE';
export type Status = 'sale' | 'pre' | 'ann' | 'grey' | 'disc';
export type Body = 'SUV' | 'Off-roader' | 'Sedan' | 'MPV' | 'Pickup' | 'Hatch or wagon';
export type Tri = 'yes' | 'some' | 'no' | 'unknown';
export type Criterion =
  | 'brand' | 'price' | 'safety' | 'resale' | 'reliability' | 'warranty'
  | 'range' | 'software' | 'space' | 'tech' | 'perf' | 'offroad';
export interface Part { s: number; why: string; have?: string[] }
export type Parts = Record<Criterion, Part>;
export type Weights = Record<Criterion, number>;

/** What the buyer told us. */
export interface Answers {
  budget: number;
  nolimit: boolean;
  seats: number[];
  bodies: Body[];
  power: 'any' | 'bev' | 'plug' | 'petrol';
  home: 'yes' | 'no';
  trips: 'rare' | 'some' | 'often';
  keep: 'short' | 'mid' | 'long';
  offroad: 'none' | 'light' | 'dunes';
  prio: Criterion[];
  mustCarplay: boolean;
  mustNcap: boolean;
  mustWarranty: boolean;
  onSale: boolean;
  ice: boolean;
}

/** A car (or one trim of it) with every number cleaned up and ready to use. */
export interface Car {
  id: string;
  raw: RawCar;
  brand: RawBrand;
  name: string;
  pt: Powertrain;
  plug: boolean;
  /** the engine runs on diesel */
  diesel: boolean;
  vatAdded: boolean;
  vatUnknown: boolean;
  priceFrom: number | null;
  priceTo: number | null;
  seats: number[];
  seatsMax: number | null;
  battery: number | null;
  rangeOfficial: number | null;
  cycle: string;
  tank: number | null;
  l100: number | null;
  wltp: number | null;
  /** electric km in a UAE summer */
  real: number | null;
  /** all km on a full battery and a full tank */
  totalReal: number | null;
  evOfficial: number | null;
  evWltp: number | null;
  dc: number | null;
  dcEstimated: boolean;
  v800: boolean | null;
  hp: number | null;
  nm: number | null;
  acc: number | null;
  L: number | null;
  W: number | null;
  H: number | null;
  WB: number | null;
  boot: number | null;
  /** with the third row in use */
  bootThird: number | null;
  ground: number | null;
  awd: boolean | null;
  f: Record<string, Feature>;
  body: Body;
  status: Status;
  ncap: RawNcap;
  parts: Parts;
  trims: Car[] | null;
  base: Car | null;
  trimIndex: number;
  trimName: string;
  adds: string[];
  trimNote: string;
}
export interface Scored { car: Car; parts: Parts; total: number }
export interface PriceSpan { pmin: number; pmax: number }
