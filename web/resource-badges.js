// Filled silhouettes keep their identity at 16-22 CSS pixels. Coordinates
// are local to the face of the medallion, with a radius of fourteen units.
export const RESOURCE_NAME_ZOOM=1.45;

function emblem(kind,color,path,...facets){
  return {kind,color,path,facets};
}
export const RESOURCE_MARKS={
  bananas:emblem('bonus','#eea319','M-3-8L1-9Q6 4-9 7L-11 5Q0 0-3-8 M0-6Q10 3 0 9Q7 8 10 3Q12-4 2-8Z',
    ['#ffde42','M-1-7H2Q11 6-2 10L-6 9Q5 4-1-7 M-3-6Q0 3-11 5Q-3 0-3-6'],
    ['#fff6a1','M2-5Q7 5-5 9Q5 3 2-5'],
    ['#acc85c','M-4-7L-3-11L0-12L3-7Z']),
  maize:emblem('bonus','#ffae18','M-8 6Q-7-3 4-10Q11-12 9-4Q7 4-2 9Z',
    ['#ffe460','M-7 3Q-5-4 5-10Q8-11 8-8Q3-7-7 3 M0-1L3-5L5-3L2 1Z M4 1L7-3L9-2L6 2Z'],
    ['#599638','M-9 8Q-12-1-7-6Q-8-2-3 5Q0 2 10 0Q7 9-4 9L-7 11Z'],
    ['#c1d654','M-7-5L-3 4L-5 6Z M-6 9Q-2 4 10 0L0 7Z']),
  rice:emblem('bonus','#c46737','M-11 0Q-8-6 0-5Q9-5 11 0L8 6Q0 12-8 6Z',
    ['#fff2cd','M-11 0Q-12-3-8-4Q-8-9-3-8Q1-12 4-8Q11-8 10-3Q13 0 7 1Q0 3-11 0'],
    ['#edd18e','M-7-3L-4-6L-3-5L-6-2Z M0 0L2-4L3-3L2 0Z M4-6L8-4L7-3L4-4Z M-10 2Q0 6 10 2L8 4Q0 8-8 4Z'],
    ['#76372a','M-6 7Q0 9 6 7V10H-6Z']),
  sheep:emblem('bonus','#fff3d2','M-9-2Q-13-6-7-8Q-4-12 0-9Q5-12 8-7Q13-5 9 0Q12 5 6 7Q0 13-6 7Q-12 5-9-2',
    ['#584137','M-5-4Q0-6 5-4L4-1L11-4Q12 2 5 2L3 8L0 10L-3 8L-5 2Q-12 2-11-4L-4-1Z'],
    ['#e2bd86','M-6-8Q-1-5-6 0Q-13 1-10-6Q-9-2-7-3Q-5-6-9-7 M6-8Q1-5 6 0Q13 1 10-6Q9-2 7-3Q5-6 9-7'],
    ['#fff7dd','M-4 0H-2V2H-4Z M2 0H4V2H2Z M-2 6L2 6L0 8Z']),
  amber:emblem('luxury','#ed7c11','M-10-3L-4-10L4-9L10-3L9 5L2 10L-7 8Z',
    ['#ffcc34','M-9-3L-4-10L4-9L7-5L1 2L-6 5Z M0 8L6 0L9 3L6 7Z'],
    ['#9a470e','M-6 5Q-4-5 4-5L2 1L6 2L-1 4Z M-7-1L-4-4L-2 0Z'],
    ['#fff4ac','M-9-3L-5-9L0-9L-5-6L-7-1Z M6-6L9-2L7-3Z']),
  citrus:emblem('luxury','#fa8811','M0-7C13-7 13 10 0 10C-13 10-13-7 0-7',
    ['#ffcd34','M-7 6Q-12-6 0-7Q-6-4-7 6 M3 9Q7 6 8 1L10 4L6 8Z'],
    ['#87b943','M-1-5Q-4-12-10-9Q-6-3-1-5 M0-5Q1-12 9-10Q6-4 0-5'],
    ['#fff5c6','M-6-1Q-5-5-1-4L-4-1Z']),
  cocoa:emblem('luxury','#ee7332','M-8 6Q-10-3 2-8L8-7Q14 4-5 10Z',
    ['#813d23','M-7 7Q-1-2 8-7Q8 3-7 7 M-5-1L2-8Q11-10 1-4Z'],
    ['#ffc156','M-8 6Q-7-5 5-7Q-3-4-8 6 M-5 9Q6 5 9-5Q9 6-5 9'],
    ['#b9c655','M6-6Q2-12-5-9Q-2-5 6-6 M5-7L8-10L10-9L8-6Z']),
  coffee:emblem('luxury','#e39b57','M-9-1C-10-10 6-13 9-6Q14 4 1 9Q-9 12-9-1',
    ['#864225','M-8 5Q-10-8 4-8Q0-6-1 0Q-2 4-8 5 M-6 7Q0 4 2 0Q5-7 8-6Q11 8-6 7'],
    ['#ffe1a6','M-8 7Q-1 3-1-1Q2-8 8-7Q3-6 1 0Q0 5-8 7 M-6-3Q-4-7 0-7Z']),
  cotton:emblem('luxury','#e6e4cf','M-8 4Q-14 0-10-6L-6-7Q0-14 6-7Q14-5 9 3Q4 9-8 4',
    ['#ffffff','M-4 4Q-7-9 0-10Q7-10 4 4Q0 7-4 4 M-10-1Q-9-7-6-6L-5 1Z M6-6L10-4L7 1Z'],
    ['#9daa4e','M-11 2Q-3 2 0 6Q4 2 11 2Q9 8 2 8L0 12L-2 11L-2 8Q-9 8-11 2']),
  dyes:emblem('luxury','#ad8bff','M-7 1L-4-3V-9H4V-3L9 2Q10 10 0 10Q-11 10-7 1',
    ['#6238ce','M-6 1Q-3 2 2 0Q7-2 7 5Q6 10-2 8Q-7 7-6 1'],
    ['#e9c476','M-5-11H5L4-7H-4Z M-5-7H5V-5H-5Z'],
    ['#e7e8ff','M-3-4H-1L-2 0L-5 3L-7 2Z M5 0L8 3H6Z']),
  furs:emblem('luxury','#bc602c','M-9-7L-5-9L0-7L6-10L9-6L6-2L8 3L10 6L6 9L3 6L0 11L-3 6L-7 9L-10 5L-7 1L-6-4Z',
    ['#f5b16c','M-9-7L-5-9L-1-7L-6-4L-6 4L-10 5L-7-1Z M8-8L5-3L7 4L10 6L6 8L3 4L4-5Z'],
    ['#6f3420','M0-6L3-3L1 0L3 3L0 8L-3 2L-1 0L-2-3Z'],
    ['#ffe8b8','M-4-10L0-8L4-10L1-5H-1Z M-2 7H2L0 11Z']),
  gypsum:emblem('luxury','#e8c69b','M-10 4L-10-4L-5-6L-3-9L4-10L6-7L4 1L9-2L11 1L4 9L-5 10Z',
    ['#fff3cf','M-10-4L-7-5L-3 7L-6 9Z M-3-9L4-10L-1 8L-3 8Z M1 8L8-2L10-1L5 8Z'],
    ['#b28f75','M-1 8L4-9L6-7L2 6Z M-7-5L-4-6L-3 3Z']),
  honey:emblem('luxury','#ffcb3f','M-10 0V-6L-5-9L0-6L5-9L10-6V0L6 3V8L0 11L-6 8V3Z',
    ['#da6c0d','M-8-1V-5L-5-7L-1-5V-1L-5 1Z M1-1V-5L5-7L8-5V-1L5 1Z M-4 4L0 2L4 4V7L0 9L-4 7Z'],
    ['#fff0a9','M-8-5L-5-7L-2-5L-6-4L-8-1Z M1-5L5-7L8-5L4-4L1-1Z M-4 4L0 2L4 4L0 5L-4 7Z']),
  incense:emblem('luxury','#eead3f','M-10 0H10L6 7L2 8L4 10H-4L-2 8L-6 7Z',
    ['#ffd981','M-10 0H9L7 3H-8Z M-6 6H5L1 8H-2Z'],
    ['#efefdc','M-4-1C-2-5-11-6-5-11C-7-6 3-5-4-1 M1-1Q6-5 2-7Q0-11 6-12Q3-10 6-7Q10-4 1-1'],
    ['#bf6328','M-6 4H6L0 6Z']),
  ivory:emblem('luxury','#ffefc8','M9-7C11 11-4 15-11 2Q4 12 2-7Z M-9-7Q-11 4 0 3Q-4-2-3-9Z',
    ['#c49b69','M2-6L9-7L5-3Q7 7-4 8Q5 6 2-6 M-9-7L-3-9L-6-5Q-8 1 0 3Q-9 3-9-7'],
    ['#fae1aa','M1-7L2-10L9-9L10-6Z M-10-7L-4-10L-2-8L-10-4Z']),
  jade:emblem('luxury','#389575','M0-10C14-10 14 10 0 10C-14 10-14-10 0-10',
    ['#99e8af','M-9 4Q-13-10 1-10Q9-10 10-2L5-5L1-1L-4-4Z M-5 8L1 4L5 7L0 10Z'],
    ['#144539','M-5 0C-5-7 5-7 5 0C5 7-5 7-5 0'],
    ['#f0ffdc','M-8-3Q-6-9 3-8L-3-6Z M4 8L7 2L8 5Z']),
  marble:emblem('luxury','#dfdeec','M-9-8H9L7-4L5-3V6L8 7L9 9H-9L-8 7L-5 6V-3L-7-4Z',
    ['#8a8da9','M-6-6H6L5-4H-5Z M-4-2H-2V6H-4Z M0-2H2V6H0Z M4-2H5V6H4Z M-8 7H8L6 8H-6Z'],
    ['#fff8dc','M-10-9H10V-7H-10Z M-7-4H6V-3H-7Z M-8 8H8V10H-8Z']),
  mercury:emblem('luxury','#bbc8df','M1-11Q3-6 7-1Q11 8 1 9Q-10 7-5-1Z M-10 0Q-6 5-10 6Q-13 5-10 0',
    ['#53698a','M-5 4Q4 7 6-1Q10 8 1 8Q-3 8-5 4'],
    ['#fffafa','M-4 1Q-3-5 1-6L0-1Z M1 6L7 2Q6 7 1 6'],
    ['#ee7352','M-8 7L-3 6L3 10L7 7L10 5L8 9L-1 11Z']),
  olives:emblem('luxury','#bad454','M-8 7Q-13-1-6-3Q2-5 1 3Q-3 11-8 7 M4 9Q-1 3 4-1Q10-5 11 2Q11 8 4 9',
    ['#658a36','M-7 7Q1 1-3-3Q3-2 0 4L-4 8Z M2-2Q-5 0-10-7Q0-9 2-2 M2-3Q0-11 9-10Q8-4 2-3'],
    ['#513955','M4 9Q0 4 4 0Q9-3 10 2Q10 9 4 9'],
    ['#f3ffbd','M-9 2Q-8-3-4-2L-6 1Z M4 4Q3 1 8 0L6 3Z M-8-6L1-2L-5-3Z']),
  pearls:emblem('luxury','#cf8da0','M-10 1Q-13-5-7-7Q-4-11-1-8Q4-12 6-7Q11-8 11-2L6 5L10 6L5 10H-6L-10 6L-6 4Z',
    ['#ffaeb9','M-10-5L-4 4L-6-7Z M-4-9L-2 2L1-9Z M3-9L3 3L7-6Z M-10 5L8 5L4 8H-6Z'],
    ['#fff9ec','M-5 1C-5-6 5-6 5 1C5 8-5 8-5 1'],
    ['#b1c7e2','M-4 4Q3 4 4-1Q6 5 0 6Z']),
  salt:emblem('luxury','#ecbbb0','M-10 6L-9-1L-4-5L-1-9L6-7L8-2L11 2L8 8L0 9Z',
    ['#fff2e4','M-9-1L-4-4L2-2L-3 1Z M-4-5L-1-9L5-7L2-4Z M2 1L6-2L11 2L6 4Z M-3 2L1 0V7L-3 8Z'],
    ['#b88880','M2-4L6-7L8-2L3 0Z M-9 0L-4 2V7L-9 5Z M6 5L11 2L8 8L6 9Z']),
  silver:emblem('luxury','#dbecff','M-10-3L2-9L9-6L11 0L9 5L-2 10L-11 6Z',
    ['#8196b5','M-10-3L-4 0L-3 5L-11 2Z M-3 1L9-6L10-2L-3 5Z M-2 7L11 0L9 5L-2 10Z'],
    ['#ffffff','M-10-3L2-9L8-6L-4 0Z M-11 3L-3 6L9 0L10 2L-3 8L-11 5Z M5-12L6-7L11-6L6-5L5 0L4-5L-1-6L4-7Z']),
  sugar:emblem('luxury','#ca9b48','M-8 8L-2-9L2-7L-4 10Z M0 10L4-9L9-8L5 10Z',
    ['#a9c850','M-1-7Q-6-12-11-6Q-7-6-2-4 M5-5Q1-10 1-12Q6-11 6-6Q9-11 11-5L7-4Z M-4 0Q-9-5-11 1Q-7 0-4 3'],
    ['#fff1a2','M-7 5L-5 2L-1 4L-2 6Z M-4-3L-3-5L1-4L0-2Z M1 5L2 3L7 4L6 6Z M3-2L4-4L9-3L8-1Z'],
    ['#e5faff','M-1 9L0 4L5 4L8 7L5 10Z']),
  tea:emblem('luxury','#eaead5','M-10-3H6V-1Q13-3 11 2Q10 6 5 5Q2 10-5 7Q-10 5-10-3',
    ['#465338','M-8-2Q-2-4 4-2Q2 1-8-2 M6 1H10Q10 3 6 3Z'],
    ['#a7c759','M-3-3Q-9-4-9-9Q-4-10-3-3 M-2-3Q-2-11 7-10Q5-4-2-3 M-8 1Q-3 4 5 1Q2 6-4 4Z'],
    ['#e5ac55','M-9 7Q-3 10 8 7L5 10H-6Z']),
  tobacco:emblem('luxury','#db8d32','M-9 7Q-13-6 8-10Q13 9-9 7',
    ['#a45026','M-8 6L8-10L9-2L0-1L8 0L5 4L-4 4Z'],
    ['#ffd584','M-10 9L6-8L-2 4L-8 10Z M-5 4L-7-2L-3 2Z M0-1L-2-6L2-3Z M-4 5L6 4L0 6Z']),
  truffles:emblem('luxury','#895337','M-10 5L-11 0L-8-5L-7-7L-1-9L3-7L5-3L10 0L11 5L8 8L-1 9L-5 7Z',
    ['#502d28','M-10 4L-8-2L-6 1L-4-4L1-2L0-6L4-4L2 4L-4 7Z'],
    ['#f2d59c','M-1 5Q-2-2 5-3Q12-1 10 6L7 9L2 8Z'],
    ['#854525','M1 4L3-1L6 0L4 3L8 1L8 5L4 4L6 8L2 6Z'],
    ['#dd9d59','M-9-3L-7-7L-3-6L-6-4Z M-4-5L-1-8L1-5Z']),
  whales:emblem('luxury','#71aac9','M-7 1Q-3-6 6-4Q13-2 10 5Q-1 11-9 2L-10-4L-12-7Q-8-8-7-5Q-4-9-2-6Q-4-3-7-3Z',
    ['#fff6d9','M-7 2Q2 6 11 1Q9 10-3 6Z M2-5Q0-11-4-10Q1-12 3-8Q4-12 9-9Q5-9 4-5Z'],
    ['#335376','M0 2Q-3 8-6 7Q-2 2-3 0Z M5-2H7V0H5Z']),
  wine:emblem('luxury','#a76bdc','M-9-4Q-10-10-4-8Q0-10 4-7Q10-8 9-2L7 2Q7 6 3 6Q1 13-3 9Q-6 8-5 5Q-10 3-8 0Z',
    ['#75b847','M-1-6Q-5-11-10-7Q-7-3-1-6 M0-6Q0-12 9-10Q7-4 0-6 M-2-6L-5-10L-3-12L0-8Z'],
    ['#6a378a','M-9-3L-6 0L-3-2L-5 2L-2 5L1 2L-1 0L2-5L2-2L6-1L9-4L7 2L4 2L3 6L0 10L-4 8L-5 5L-8 4Z'],
    ['#e3b8ff','M-8-5H-5V-3H-8Z M-2-5H1V-3H-2Z M4-5H7V-3H4Z M-5 0H-2V2H-5Z M1 0H4V2H1Z M-2 5H1V7H-2Z']),
  wheat:emblem('bonus','#f0b330','M-7 10L3-6L5-5L-5 11Z M3-4Q1-9 7-11Q9-6 3-4 M1 0Q-4-3-1-9Q3-6 1 0 M-2 4Q-7 1-5-5Q-1-3-2 4 M-5 8Q-10 6-9 0Q-5 1-5 8',
    ['#ffe49a','M2-2Q5-6 11-4Q9 0 2-2 M-1 3Q2-2 8 0Q6 5-1 3 M-4 7Q-1 2 5 5Q2 10-4 7'],
    ['#fff1b1','M3-4Q2-9 7-11L5-6Z M-4-4L-2 2Q-6 0-4-4']),
  cattle:emblem('bonus','#fff2cf','M-6-4Q-11-3-11-9Q-7-5-4-7L4-7Q7-5 11-9Q11-3 6-4L4 7Q0 11-4 7Z',
    ['#bb683d','M-6-4L-11-3Q-11 0-6 0L-4 4L-1-4L-3-7L-6-6Z M6-4L11-3Q11 0 6 0L4 4L2-4L4-6L6-6Z'],
    ['#f0af8a','M-5 5Q-5 2 0 2Q5 2 5 5Q5 10 0 10Q-5 10-5 5'],
    ['#382e2a','M-4-3H-2V-1H-4Z M2-3H4V-1H2Z M-3 4H-1V7H-3Z M1 4H3V7H1Z']),
  deer:emblem('bonus','#dc8a35','M-5 2L-9-2L-4-1Q0-4 4-1L9-2L5 2L2 9L0 11L-2 9Z',
    ['#ffe7ab','M-3-1L-10-4L-11-8L-8-6L-6-5L-6-10L-4-11L-4-6L-1-8L-2-4L-4-4L-1-1Z M3-1L10-4L11-8L8-6L6-5L6-10L4-11L4-6L1-8L2-4L4-4L1-1Z M0 0L3 6L0 10L-3 6Z'],
    ['#442c22','M-4 1H-2V3H-4Z M2 1H4V3H2Z M-2 7H2L0 11Z']),
  fish:emblem('bonus','#50bedc','M-6-2L-11-7L-10 0L-11 6L-6 2Q4 10 12 0Q5-10-6-2',
    ['#1582a9','M-5-3L0-9L4-5 M-4 4L1 8L3 4'],
    ['#d4fcff','M-6 1Q2 4 11-1Q6 8-6 1 M-4-2Q2-6 8-3L0-3Z'],
    ['#113449','M4-1.5A1.55 1.55 0 1 0 7-1.5A1.55 1.55 0 1 0 4-1.5']),
  crabs:emblem('bonus','#f56937','M-7 0Q-4-4 0-3Q4-4 7 0L5 5Q0 9-5 5Z M-6 2Q-13-1-10-7L-8-4L-6-9Q-2-5-6-2Z M6 2Q13-1 10-7L8-4L6-9Q2-5 6-2Z',
    ['#ffb15c','M-6 0L-10 1L-11 5L-8 3L-5 2 M-6 3L-9 6L-8 9L-6 6L-4 5 M6 0L10 1L11 5L8 3L5 2 M6 3L9 6L8 9L6 6L4 5 M-5 1Q0-5 5 1Q0-1-5 1'],
    ['#ffe599','M-4-4H-2V-2H-4Z M2-4H4V-2H2Z']),
  turtles:emblem('luxury','#9cdd86','M-2-5Q-5-12 0-12Q5-12 2-5 M-4-4Q-11-7-11 3Q-9 4-5 0 M4-4Q11-7 11 3Q9 4 5 0 M-4 4L-8 8L-6 10L-2 6 M4 4L8 8L6 10L2 6',
    ['#e9cd62','M0-7Q10-5 4 6L0 9L-4 6Q-10-5 0-7'],
    ['#3d824f','M0-6L4-3L1-2L-3-3Z M-4-2L-2 0L-4 4Z M4-2L2 0L4 4Z M-3 5L0 3L3 5L0 7Z'],
    ['#184f3c','M-2-1L0-2L2-1L2 2L0 3L-2 2Z']),
  stone:emblem('bonus','#b2a694','M-11 3L-9-4L-3-8L4-7L10-3L11 4L1 8L-7 7Z',
    ['#f5e8ce','M-9-4L-3-8L4-7L10-3L0 0L-5-1Z'],
    ['#7a7068','M0 0L10-3L11 4L1 8Z M-11 3L-8-3L-7 7Z'],
    ['#fff6d9','M-5-1L0 0L1 8L-1 3Z']),
  copper:emblem('bonus','#e57637','M-11 3L-7-5L0-9L6-6L10-1L9 5L1 9L-7 7Z',
    ['#ffb16e','M-11 3L-7-5L-1-8L-4-1 M-3-1L0-9L6-6L5-2Z M1 3L7 1L9 5L2 8Z'],
    ['#9c4225','M-5 0L1-2L3 1L0 5L-6 7Z M6-5L10-1L7 1L3 0Z'],
    ['#5dd6be','M-9 3L-6-3L-3-2L-5 4Z M0 4L2 1L5 0L3 4L1 7Z'],
    ['#ffdda5','M-3-4L0-9L5-6L1-6L0-3Z']),
  iron:emblem('strategic','#98abbc','M-11 1L-9-4L3-8L9-5L11 2L-3 9L-10 6Z',
    ['#f8faf1','M-9-4L3-8L9-5L-3 0Z'],
    ['#657b92','M-3 0L9-5L11 2L-3 9Z'],
    ['#cedce2','M-2 1L9-4L9-2L-2 3Z M-9-3L-4 1L-4 3L-10 0Z'],
    ['#485d78','M-3 6L10 0L11 2L-3 9Z']),
  horses:emblem('strategic','#dc9253','M-8 8L-8 2Q-8-6-3-8L0-11L1-7L5-9L5-5L10 2L8 6L2 4L0 2L3 9Z',
    ['#ab512b','M-3-8L0-7Q-6 1-4 8L-11 4L-8 1L-11 0Q-9-6-3-8 M1 3L3 9L0 8L-2 1Z'],
    ['#ffedca','M3-6L5-5L10 2L7 4L4 0Z M-6 8L-2 6L2 7L3 9L-6 9Z'],
    ['#422b2d','M1-4H3V-2H1Z M7 2L10 1L9 4H6Z']),
  gold:emblem('luxury','#d89124','M-11 5L-9-1L-5-2L-4-7H4L5-2L9-1L11 5L8 7H-8Z',
    ['#ffce3f','M-5-2L-4-7H4L5-2Z M-10 5L-9 0H-2L-1 5Z M1 5L2 0H9L10 5Z'],
    ['#fff3a2','M-4-7H4L-1-5H-4Z M-9 0H-2L-8 3H-10Z M2 0H9L2 3Z'],
    ['#985121','M-8-1H8L2 0L1 6H-1L-2 0Z']),
  gems:emblem('luxury','#b87dff','M-11-3L-6-8H6L11-3L0 10Z',
    ['#763adb','M-11-3L-5-3L0 10Z M11-3L5-3L0 10Z'],
    ['#ffd1ff','M-5-3L0-8L5-3Z M-11-3L-6-8L-5-3Z M0 10L-5-3H-2Z'],
    ['#fffaff','M5-3L6-8L11-3Z M-6-8L-3-11L-4-7L-1-6L-6-5L-8-2L-8-6L-10-7Z']),
  spices:emblem('luxury','#ef4d36','M1-4Q11-8 9 1Q6 10-11 7Q0 5 1-4',
    ['#ffaf46','M1-4Q8-7 9-1Q4-4 3-1Q1 6-8 7Q0 4 1-4'],
    ['#96da57','M5-4Q5-11-3-10L-5-7Q2-9 2-5L-2-3L3-2L5 0L6-4L9-4Z'],
    ['#a9c854','M-3-5Q-10-7-10-2Q-6 1-3-5']),
  silk:emblem('luxury','#c668ad','M-10-5Q-6-10 3-7Q9-8 10-4L6 6Q4 11-3 7L-10 5Z',
    ['#ffd5ef','M-10-5Q-6-10 3-7L0 2Q-5-1-10 5Z M10-5Q6-7 6-3L3 7L6 6Z'],
    ['#fb9ed1','M-9 3L-9-5L-5-7L-5 0Z M-1 1Q3-3 5-7L1 6L-3 5Z'],
    ['#ffdf8e','M-10 3Q-6-2 3 3L7 2L6 4Q0 6-5 3L-10 5Z']),
  oil:emblem('strategic','#b4d6ed','M0-12Q3-8 7 0A7.5 7.5 0 1 1-7 0Q-4-6 0-12',
    ['#0d182b','M0-9Q3-4 5.7 1A6 6 0 1 1-5.7 1Q-3-5 0-9'],
    ['#376c9a','M1-6L5 1Q7 6 1 8Q4 4 1-6'],
    ['#fffce1','M-1-6Q-9 2-3 5Q-5 2-1-6 M-2 6H0V8H-2Z']),
  uranium:emblem('strategic','#d1f273','M-2-3L-6-9Q0-13 6-9L2-3Z M-3 0H-11Q-11 7-5 10L-1 3Z M3 0H11Q11 7 5 10L1 3Z M-2 0A2 2 0 1 1 2 0A2 2 0 1 1-2 0',
    ['#f7ffcf','M-5-8Q0-12 5-8L0-8Z M-10 1L-7 6L-9 5Z M8 1H11L9 4Z']),
  niter:emblem('strategic','#f4efd6','M-6 8L-11-2L-9-4L-5-2L-4-7L0-11L3-8L3-2L8-6L10-3L6 7L0 10Z',
    ['#b2a795','M0 10L0-5L3-8L3-2L1 9Z M2 9L8-3L10-3L6 7Z M-9-4L-5-2L-2 8L-7 0Z'],
    ['#ffffff','M-4-7L0-11L3-8L0-6Z M3-2L8-6L8-3L2 4Z'],
    ['#e5bd60','M-7 7L-1 5L6 6L4 9L0 10Z']),
  coal:emblem('strategic','#8392a4','M-11 2L-7-5L-4-4L-1-9L6-7L8-2L11 1L8 7L0 9L-8 7Z',
    ['#222534','M-9 3L-7-3L-2-2L-1 5L-4 6Z M-2-5L-1-8L5-6L6-2L2 1Z M1 4L6-1L9 1L7 6L1 8Z'],
    ['#b8c2cf','M-7-5L-2-2L-8-2Z M-4-4L-1-9L5-7L-1-6Z M1 3L5-1L9 1Z'],
    ['#4b5467','M-1-6L3-2L0-1Z M-8 0L-5 0L-4 5Z M2 4L8 2L6 5Z']),
  aluminum:emblem('strategic','#b4e4fc','M-10-3L1-9Q8-11 10-3Q12 2 7 5L-3 9Q-13 10-10-3',
    ['#f1fbff','M-9-3L1-9Q5-10 7-8L-4-3Z M0 2L10-3L10 0L0 5Z'],
    ['#5983a3','M-1 6L10 1L7 5L-3 9Z M-10 2A6 7 0 1 1 2 2A6 7 0 1 1-10 2'],
    ['#deeffa','M-9 2A5 6 0 1 1 1 2A5 6 0 1 1-9 2'],
    ['#1c404e','M-7 2A3 4 0 1 1-1 2A3 4 0 1 1-7 2'])
};

const rims={
  bonus:['#fff1cb','#ceaa65','#745633'],
  strategic:['#fff1bf','#f4995a','#92392d'],
  luxury:['#ffeefe','#dfafff','#79549e']
};
const sprites=new Map();
const face=14,pad=3,side=2*(face+pad);

function gradient(g,colors){
  if(!g)return colors[1];
  g.addColorStop(0,colors[0]);g.addColorStop(.55,colors[1]);g.addColorStop(1,colors[2]);
  return g;
}

function paint(c,mark,x,y,r){
  c.save();
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);
  c.shadowColor='#031218d9';c.shadowBlur=r*.16;c.shadowOffsetY=r*.08;
  c.fillStyle=gradient(c.createRadialGradient?.(x-r*.3,y-r*.52,0,x,y,r),
    ['#3a535c','#172d3a','#081422']);
  c.fill();
  c.shadowBlur=0;c.shadowOffsetY=0;
  c.lineWidth=r*.24;c.strokeStyle='#09101e';c.stroke();
  c.lineWidth=r*.13;
  c.strokeStyle=gradient(c.createLinearGradient?.(x,y-r,x,y+r),rims[mark.kind]);
  c.stroke();
  c.translate(x,y);c.scale(r/face,r/face);
  c.fillStyle=mark.color;c.fill(new Path2D(mark.path));
  for(const [color,d] of mark.facets){
    c.fillStyle=color;c.fill(new Path2D(d));
  }
  c.restore();
}

// Bake one tiny high-density sprite per encountered type. The map's own
// static layer handles panning, selection and visibility invalidation.
function badge(mark){
  if(sprites.has(mark))return sprites.get(mark);
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=side*2;
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  paint(ctx,mark,side,side,face*2);
  sprites.set(mark,canvas);
  return canvas;
}

export function drawResource(c,t,p,zoom,name){
  const mark=RESOURCE_MARKS[t.resource];
  if(!mark||t.hidden||zoom<=.55)return;
  const radius=Math.max(5.5,Math.min(10.5,zoom*5.5));
  const image=badge(mark);
  if(image){
    const width=Math.round(radius*side/face);
    c.drawImage(image,Math.round(p.x-width/2),Math.round(p.y-width/2),width,width);
  }else paint(c,mark,p.x,p.y,radius);
  if(name&&zoom>RESOURCE_NAME_ZOOM)drawResourceLabel(c,t,p,name);
}

export function drawResourceLabel(c,t,{x,y,above},name){
  const mark=RESOURCE_MARKS[t.resource];
  if(!mark||t.hidden)return;
  c.save();
  c.font='11px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
  const width=c.measureText(name).width+10,top=Math.round(y)+(above?-31:13);
  c.fillStyle='#0b1b29ef';c.fillRect(x-width/2,top,width,17);
  c.fillStyle='#fff4db';c.fillText(name,x,top+9);
  c.restore();
}
