/* lecture-studio — stage color themes.
   Every color the engine draws comes from one of these role names, so a new theme only has to fill the same keys.

   Roles
     ink, paper          text on light / light card background
     muted               secondary text on light cards
     deep, ocean, forest, teal, slate
                         dark card and wall colors (cycled for cards, rooms and steps)
     accent              main brand accent (pills, hash marks, highlights on light)
     mint                highlight on dark backgrounds (labels, borders, check marks)
     sky, ice, seafoam, sage
                         secondary light tints (body text on dark, light walls)
     spark, sparkSoft, sparkBg
                         the one warm warning/attention color, its light text tint and its pale background
     progress            HUD progress bar
     codeBg              code card background
     floorSand, floorMist, floorSlate, floorPaper
                         floor strips under rooms
     dotHi, dotLo        highlight / shade of the dot host (body = spark)
     rooms               scene background presets {wall, floor, dark}
     cycle               default room order when a scene has no `room`
*/
(function () {
  const bluegreen = {
    name: 'bluegreen',
    ink: '#10202C', paper: '#F1F6F5', muted: '#334E5E',
    deep: '#0B2E4E', ocean: '#0E4D8B', forest: '#14453D', teal: '#145E63', slate: '#0E2233',
    accent: '#0D9488', mint: '#7BE0C3', sky: '#9DD3EE', ice: '#D8EEF7', seafoam: '#BBE6DF', sage: '#C4E4D4',
    spark: '#F26430', sparkSoft: '#FFB399', sparkBg: '#FFF4EF',
    progress: '#2DD4BF', codeBg: '#0D1E2B',
    floorSand: '#C8DCD7', floorMist: '#DCE9E6', floorSlate: '#162B3A', floorPaper: '#F1F6F5',
    dotHi: '#FF8D57', dotLo: '#D44517',
  };
  bluegreen.rooms = {
    deep:   { wall: bluegreen.deep,   floor: bluegreen.floorSand,  dark: true },
    ice:    { wall: bluegreen.ice,    floor: bluegreen.floorPaper, dark: false },
    forest: { wall: bluegreen.forest, floor: bluegreen.floorMist,  dark: true },
    mint:   { wall: '#B6E6D9',        floor: bluegreen.floorPaper, dark: false },
    ocean:  { wall: bluegreen.ocean,  floor: bluegreen.floorSand,  dark: true },
    sky:    { wall: bluegreen.sky,    floor: bluegreen.floorPaper, dark: false },
    teal:   { wall: bluegreen.teal,   floor: bluegreen.floorMist,  dark: true },
    sage:   { wall: bluegreen.sage,   floor: bluegreen.floorPaper, dark: false },
    slate:  { wall: bluegreen.slate,  floor: bluegreen.floorSlate, dark: true },
  };
  bluegreen.cycle = ['ice', 'forest', 'mint', 'deep', 'sky', 'teal', 'sage', 'ocean'];

  // Warm alternative: navy + plum walls, butter highlights, tomato spark.
  const sunset = {
    name: 'sunset',
    ink: '#1E1A2B', paper: '#FBF6EF', muted: '#4A4458',
    deep: '#24305E', ocean: '#374785', forest: '#5B3758', teal: '#3E5C76', slate: '#1A1A2E',
    accent: '#D1495B', mint: '#FFD166', sky: '#F8C8A8', ice: '#FCE8D8', seafoam: '#F6DCC6', sage: '#EADBC8',
    spark: '#EF6F3C', sparkSoft: '#FFC2A6', sparkBg: '#FFF1EA',
    progress: '#FFD166', codeBg: '#17162A',
    floorSand: '#E8D8C4', floorMist: '#EFE3D3', floorSlate: '#24233A', floorPaper: '#FBF6EF',
    dotHi: '#FF9A6B', dotLo: '#C9471B',
  };
  sunset.rooms = {
    deep:   { wall: sunset.deep,   floor: sunset.floorSand,  dark: true },
    ice:    { wall: sunset.ice,    floor: sunset.floorPaper, dark: false },
    forest: { wall: sunset.forest, floor: sunset.floorMist,  dark: true },
    mint:   { wall: '#FFE7A8',     floor: sunset.floorPaper, dark: false },
    ocean:  { wall: sunset.ocean,  floor: sunset.floorSand,  dark: true },
    sky:    { wall: sunset.sky,    floor: sunset.floorPaper, dark: false },
    teal:   { wall: sunset.teal,   floor: sunset.floorMist,  dark: true },
    sage:   { wall: sunset.sage,   floor: sunset.floorPaper, dark: false },
    slate:  { wall: sunset.slate,  floor: sunset.floorSlate, dark: true },
  };
  sunset.cycle = ['ice', 'deep', 'sage', 'forest', 'sky', 'ocean', 'mint', 'teal'];

  // Quiet grayscale with a single cobalt accent — good for dense technical talks.
  const mono = {
    name: 'mono',
    ink: '#16181D', paper: '#F5F5F2', muted: '#4B5058',
    deep: '#1F2329', ocean: '#2C323B', forest: '#363C45', teal: '#2A3440', slate: '#121418',
    accent: '#2F5BEA', mint: '#A9C1FF', sky: '#C9D2DE', ice: '#E7E9EC', seafoam: '#DADDE2', sage: '#E2E2DC',
    spark: '#F25C3B', sparkSoft: '#FFB8A6', sparkBg: '#FFF0EC',
    progress: '#2F5BEA', codeBg: '#111317',
    floorSand: '#D9D9D3', floorMist: '#E4E4DF', floorSlate: '#1B1E23', floorPaper: '#F5F5F2',
    dotHi: '#FF8C70', dotLo: '#C63F22',
  };
  mono.rooms = {
    deep:   { wall: mono.deep,   floor: mono.floorSand,  dark: true },
    ice:    { wall: mono.ice,    floor: mono.floorPaper, dark: false },
    forest: { wall: mono.forest, floor: mono.floorMist,  dark: true },
    mint:   { wall: '#DCE4F7',   floor: mono.floorPaper, dark: false },
    ocean:  { wall: mono.ocean,  floor: mono.floorSand,  dark: true },
    sky:    { wall: mono.sky,    floor: mono.floorPaper, dark: false },
    teal:   { wall: mono.teal,   floor: mono.floorMist,  dark: true },
    sage:   { wall: mono.sage,   floor: mono.floorPaper, dark: false },
    slate:  { wall: mono.slate,  floor: mono.floorSlate, dark: true },
  };
  mono.cycle = ['ice', 'deep', 'sage', 'ocean', 'sky', 'forest', 'mint', 'slate'];

  window.LS_THEMES = Object.assign(window.LS_THEMES || {}, { bluegreen, sunset, mono });
})();
