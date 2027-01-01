// ---------------------------------------------------------------------------
// THE 900 — property data (taken from the leasing-site screenshots)
// Pixel rectangles are traced from the floor-plate screenshots, then converted
// into 3D world units in building.js.  [x1, y1, x2, y2]
// ---------------------------------------------------------------------------

export const PROPERTY = {
  name: 'THE 900',
  tagline: 'Luxury Studio, 1 & 2 Bedroom Residences',
  address: '900 S Vermont Ave · James M Wood Blvd · Koreatown, Los Angeles',
  phone: '(213) 555-0900',
};

// Floor plans (3D renders cropped from the screenshots)
// hotspots: u/v = position on the plan image (0..1 from top-left)
export const PLANS = {
  'S1-3': { beds: 0, baths: 1, sqft: 615, price: 2400, label: 'Studio',
    hotspots: [
      { room: 'living', u: 0.52, v: 0.18 }, { room: 'bedroom', u: 0.32, v: 0.42 },
      { room: 'kitchen', u: 0.80, v: 0.62 }, { room: 'bathroom', u: 0.27, v: 0.80 } ] },
  'A5-1': { beds: 1, baths: 1, sqft: 690, price: 2650, label: '1 Bedroom',
    hotspots: [
      { room: 'bedroom', u: 0.22, v: 0.26 }, { room: 'living', u: 0.74, v: 0.24 },
      { room: 'kitchen', u: 0.78, v: 0.62 }, { room: 'bathroom', u: 0.30, v: 0.82 } ] },
  'A5-4': { beds: 1, baths: 1, sqft: 705, price: 2695, label: '1 Bedroom',
    hotspots: [
      { room: 'living', u: 0.36, v: 0.26 }, { room: 'kitchen', u: 0.22, v: 0.62 },
      { room: 'bedroom', u: 0.76, v: 0.27 }, { room: 'bathroom', u: 0.56, v: 0.80 } ] },
  'A5-5': { beds: 1, baths: 1, sqft: 678, price: 2620, label: '1 Bedroom + Balcony',
    hotspots: [
      { room: 'balcony', u: 0.22, v: 0.06 }, { room: 'living', u: 0.30, v: 0.28 },
      { room: 'bedroom', u: 0.72, v: 0.27 }, { room: 'kitchen', u: 0.26, v: 0.66 },
      { room: 'bathroom', u: 0.70, v: 0.84 } ] },
  'A2-1': { beds: 1, baths: 1, sqft: 838, price: 3409, label: '1 Bedroom',
    hotspots: [
      { room: 'bedroom', u: 0.22, v: 0.24 }, { room: 'living', u: 0.66, v: 0.22 },
      { room: 'kitchen', u: 0.62, v: 0.56 }, { room: 'bathroom', u: 0.24, v: 0.60 } ] },
  'A2-2': { beds: 1, baths: 1, sqft: 820, price: 3295, label: '1 Bedroom + Balcony',
    hotspots: [
      { room: 'balcony', u: 0.76, v: 0.07 }, { room: 'kitchen', u: 0.30, v: 0.27 },
      { room: 'living', u: 0.64, v: 0.33 }, { room: 'bedroom', u: 0.60, v: 0.64 },
      { room: 'bathroom', u: 0.26, v: 0.66 } ] },
  'A3-2': { beds: 1, baths: 1, sqft: 768, price: 2727, label: '1 Bedroom',
    hotspots: [
      { room: 'living', u: 0.30, v: 0.24 }, { room: 'bedroom', u: 0.72, v: 0.24 },
      { room: 'kitchen', u: 0.26, v: 0.60 }, { room: 'bathroom', u: 0.66, v: 0.76 } ] },
  'B6-1': { beds: 2, baths: 2, sqft: 1045, price: 3950, label: '2 Bedroom',
    hotspots: [
      { room: 'bedroom', u: 0.32, v: 0.18 }, { room: 'bedroom2', u: 0.64, v: 0.18 },
      { room: 'bathroom', u: 0.62, v: 0.48 }, { room: 'kitchen', u: 0.40, v: 0.60 },
      { room: 'living', u: 0.62, v: 0.82 } ] },
};

export const ROOMS = {
  living:   { name: 'Living & Kitchen', img: 'assets/interiors/living_kitchen.jpg', pos: '50% 50%' },
  kitchen:  { name: 'Chef’s Kitchen',   img: 'assets/interiors/living_kitchen.jpg', pos: '78% 55%' },
  bedroom:  { name: 'Primary Bedroom',  img: 'assets/interiors/bedroom.jpg',        pos: '50% 50%' },
  bedroom2: { name: 'Second Bedroom',   img: 'assets/interiors/bedroom.jpg',        pos: '30% 50%' },
  bathroom: { name: 'Spa Bathroom',     img: 'assets/interiors/bathroom.jpg',       pos: '50% 50%' },
  balcony:  { name: 'Private Balcony',  img: 'assets/interiors/balcony_view.jpg',   pos: '50% 50%' },
};

// Two floor-plate layouts traced from the screenshots
// A = floors 2-4 (39 homes)  ·  B = floors 5-6 (38 homes)
export const LAYOUTS = {
  A: {
    origin: [198, 327],
    units: {
      39: [198, 327, 245, 397], 38: [245, 327, 291, 397], 37: [291, 327, 329, 397],
      36: [329, 327, 376, 397], 35: [376, 327, 423, 397], 34: [423, 327, 470, 397],
      33: [470, 327, 517, 397], 32: [517, 327, 572, 405],
      '01': [153, 355, 198, 425], '02': [153, 425, 210, 482], '03': [210, 405, 250, 465],
      '04': [270, 405, 315, 475], '05': [315, 405, 360, 472], '06': [360, 405, 398, 470],
      '07': [398, 405, 438, 458], 31: [487, 405, 572, 432], 30: [487, 432, 525, 502],
      '08': [420, 458, 476, 515], '09': [420, 515, 492, 562], 10: [492, 515, 538, 562],
      11: [538, 515, 585, 573], 29: [525, 460, 590, 512], 28: [590, 460, 637, 512],
      27: [637, 460, 685, 512], 26: [685, 460, 733, 512], 25: [733, 432, 795, 512],
      24: [750, 387, 812, 432], 23: [750, 326, 796, 387], 22: [796, 326, 856, 375],
      21: [822, 375, 886, 409], 20: [822, 409, 886, 443], 19: [822, 443, 886, 490],
      18: [822, 490, 897, 522], 17: [822, 522, 897, 587], 16: [775, 522, 822, 575],
      15: [728, 522, 775, 575], 14: [681, 522, 728, 575], 13: [633, 522, 681, 575],
      12: [585, 522, 633, 575],
    },
    corridors: [[198, 397, 517, 405], [476, 405, 487, 515], [476, 512, 822, 522],
      [812, 375, 822, 522], [795, 432, 812, 512], [250, 405, 270, 465], [438, 405, 476, 458]],
  },
  B: {
    origin: [187, 312],
    units: {
      38: [187, 312, 234, 382], 37: [234, 312, 281, 382], 36: [281, 312, 318, 382],
      35: [318, 312, 366, 382], 34: [366, 312, 413, 382], 33: [413, 312, 460, 382],
      32: [460, 312, 507, 382], 31: [507, 312, 562, 390],
      '01': [143, 341, 188, 410], '02': [143, 410, 200, 466], '03': [200, 390, 238, 458],
      '04': [260, 390, 304, 462], '05': [304, 390, 350, 458], '06': [350, 390, 388, 458],
      '07': [388, 390, 428, 455], 30: [476, 390, 562, 417], 29: [476, 417, 515, 490],
      '08': [410, 445, 466, 500], '09': [402, 500, 482, 548], 10: [482, 500, 528, 548],
      11: [528, 500, 575, 558], 28: [515, 445, 580, 497], 27: [580, 445, 627, 497],
      26: [627, 445, 675, 497], 25: [675, 445, 738, 497], 24: [738, 417, 785, 497],
      23: [738, 370, 802, 417], 22: [738, 311, 785, 370], 21: [785, 311, 846, 358],
      20: [812, 358, 876, 417], 19: [812, 417, 876, 475], 18: [812, 475, 887, 522],
      17: [812, 522, 887, 572], 16: [765, 507, 812, 558], 15: [717, 507, 765, 558],
      14: [670, 507, 717, 558], 13: [623, 507, 670, 558], 12: [575, 507, 623, 558],
    },
    corridors: [[187, 382, 507, 390], [466, 390, 476, 500], [466, 497, 812, 507],
      [802, 358, 812, 507], [785, 417, 802, 497], [238, 390, 260, 458], [428, 390, 466, 445]],
  },
};

// Availability exactly as shown on the leasing-site screenshots
// status: 'now' = Available Now (teal) · 'soon' = Coming Soon (coral)
export const FLOORS = [
  { n: 6, layout: 'B', units: { '01': ['A2-1', 'now'], 11: ['A3-2', 'now'], 21: ['A5-4', 'now'], 24: ['A5-5', 'now'], 17: ['B6-1', 'soon'] } },
  { n: 5, layout: 'B', units: { '02': ['A2-1', 'now'], 10: ['A3-2', 'now'], 18: ['A3-2', 'now'], 22: ['A2-2', 'now'], 31: ['B6-1', 'soon'], 32: ['A5-4', 'soon'] } },
  { n: 4, layout: 'A', units: { 13: ['A5-1', 'now'], 24: ['A5-5', 'now'], 39: ['A3-2', 'soon'] } },
  { n: 3, layout: 'A', units: { 37: ['S1-3', 'now'], 38: ['S1-3', 'soon'] } },
  { n: 2, layout: 'A', units: { 15: ['A5-1', 'now'] } },
];

export const fmtPrice = (p) => '$' + p.toLocaleString('en-US');
export const bedLabel = (p) => (p.beds === 0 ? 'Studio' : `${p.beds} Bed`) + ` · ${p.baths} Bath`;

