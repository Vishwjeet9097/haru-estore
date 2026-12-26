export interface CalendarMonthMeta {
  month: number; // 1..12
  monthIndex: number; // 0..11
  name: string;
  shortName: string;
  korean: string;
  friendName: string;
  subtitle: string;
  accentHex: string;
  softHex: string;
  weekendSunHex: string;
  weekendSatHex: string;
  defaultImageUrl: string;
  illustrationPrompt: string;
}

export const CALENDAR_YEAR = 2027;
export const WEEKDAYS_SUNDAY_START = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

export const PASTEL_FRIENDS_MONTHS: CalendarMonthMeta[] = [
  {
    month: 1,
    monthIndex: 0,
    name: 'January',
    shortName: 'Jan',
    korean: '1월',
    friendName: 'Milo the Sweater Kitten',
    subtitle: 'Quiet snow & warm beginnings',
    accentHex: '#6D8EA0',
    softHex: '#E9F2F7',
    weekendSunHex: '#FBECEE',
    weekendSatHex: '#EDF4FA',
    defaultImageUrl: '',
    illustrationPrompt:
      'Cute pastel watercolor kitten wearing a cozy pale-blue knit sweater with tiny falling snowflakes around it, gentle coloured-pencil outlines, isolated on pure warm cream #FDFBF7 background, no text, no border, children’s stationery illustration.',
  },
  {
    month: 2,
    monthIndex: 1,
    name: 'February',
    shortName: 'Feb',
    korean: '2월',
    friendName: 'Bori the Cocoa Panda',
    subtitle: 'Sweet tea & small kindnesses',
    accentHex: '#B9787E',
    softHex: '#F9EBEE',
    weekendSunHex: '#FCEEF0',
    weekendSatHex: '#EEF3F9',
    defaultImageUrl: '',
    illustrationPrompt:
      'Adorable pastel watercolor baby panda holding a warm blush teacup with tiny floating hearts, soft coloured-pencil shading, isolated on pure warm cream #FDFBF7 background, no text, no border, Seoul stationery aesthetic.',
  },
  {
    month: 3,
    monthIndex: 2,
    name: 'March',
    shortName: 'Mar',
    korean: '3월',
    friendName: 'Yul the Sleeping Fox',
    subtitle: 'Soft petals & fresh breeze',
    accentHex: '#C28258',
    softHex: '#FAF0E6',
    weekendSunHex: '#FCEEEE',
    weekendSatHex: '#EEF5F0',
    defaultImageUrl: '',
    illustrationPrompt:
      'Sweet pastel watercolor orange fox curled up peacefully asleep with small tulips and sparkles, gentle brown pencil outlines, isolated on pure warm cream #FDFBF7 background, no text, no frame.',
  },
  {
    month: 4,
    monthIndex: 3,
    name: 'April',
    shortName: 'Apr',
    korean: '4월',
    friendName: 'Pip the Sprout Penguin',
    subtitle: 'Little sprouts & bright mornings',
    accentHex: '#6F8F72',
    softHex: '#ECF4EC',
    weekendSunHex: '#FBEFF1',
    weekendSatHex: '#EDF5FA',
    defaultImageUrl: '',
    illustrationPrompt:
      'Chubby pastel watercolor baby penguin with a tiny green two-leaf sprout on its head and golden sparkles, soft coloured-pencil texture, isolated on pure warm cream #FDFBF7 background, no text, no border.',
  },
  {
    month: 5,
    monthIndex: 4,
    name: 'May',
    shortName: 'May',
    korean: '5월',
    friendName: 'Dodo the Daisy Lamb',
    subtitle: 'Slow walks & sunlit daisies',
    accentHex: '#A78B56',
    softHex: '#F8F3E4',
    weekendSunHex: '#FCEFF1',
    weekendSatHex: '#F1F5EC',
    defaultImageUrl: '',
    illustrationPrompt:
      'Fluffy pastel watercolor lamb standing among tiny white daisies and a soft yellow star, gentle sepia ink lines, isolated on pure warm cream #FDFBF7 background, no text, no frame.',
  },
  {
    month: 6,
    monthIndex: 5,
    name: 'June',
    shortName: 'Jun',
    korean: '6월',
    friendName: 'Gom the Naptime Bear',
    subtitle: 'Rainy afternoons & cosy naps',
    accentHex: '#8E755B',
    softHex: '#F3ECE5',
    weekendSunHex: '#FBEFF0',
    weekendSatHex: '#EFF4F8',
    defaultImageUrl: '',
    illustrationPrompt:
      'Warm brown pastel watercolor bear cub peacefully napping against sage and blush cushions, delicate coloured-pencil texture, isolated on pure warm cream #FDFBF7 background, no text, no border.',
  },
  {
    month: 7,
    monthIndex: 6,
    name: 'July',
    shortName: 'Jul',
    korean: '7월',
    friendName: 'Toto the Berry Bunny',
    subtitle: 'Summer gardens & joyful notes',
    accentHex: '#C27E74',
    softHex: '#FAEEEA',
    weekendSunHex: '#FCEEF0',
    weekendSatHex: '#EDF5F4',
    defaultImageUrl: '',
    illustrationPrompt:
      'Gentle pastel watercolor lop-eared bunny sitting between small wild rose berries and leafy twigs, warm storybook outlines, isolated on pure warm cream #FDFBF7 background, no text, no frame.',
  },
  {
    month: 8,
    monthIndex: 7,
    name: 'August',
    shortName: 'Aug',
    korean: '8월',
    friendName: 'Sora the Floating Otter',
    subtitle: 'Gentle waves & starry skies',
    accentHex: '#5D8AA8',
    softHex: '#E8F2F8',
    weekendSunHex: '#FCEFF1',
    weekendSatHex: '#EAF3FA',
    defaultImageUrl: '',
    illustrationPrompt:
      'Playful pastel watercolor river otter floating on its back in pale blue ripples beside a tiny golden star, soft pencil shading, isolated on pure warm cream #FDFBF7 background, no text, no border.',
  },
  {
    month: 9,
    monthIndex: 8,
    name: 'September',
    shortName: 'Sep',
    korean: '9월',
    friendName: 'Hana the Autumn Fawn',
    subtitle: 'Golden leaves & fresh pages',
    accentHex: '#B67B52',
    softHex: '#F7EDE4',
    weekendSunHex: '#FCEEF0',
    weekendSatHex: '#F0F4EE',
    defaultImageUrl: '',
    illustrationPrompt:
      'Sweet spotted pastel watercolor fawn surrounded by three drifting autumn oak leaves, warm storybook ink linework, isolated on pure warm cream #FDFBF7 background, no text, no border.',
  },
  {
    month: 10,
    monthIndex: 9,
    name: 'October',
    shortName: 'Oct',
    korean: '10월',
    friendName: 'Bami the Quiet Owl',
    subtitle: 'Evening tea & mindful plans',
    accentHex: '#7A8363',
    softHex: '#EFF2E8',
    weekendSunHex: '#FBEFF0',
    weekendSatHex: '#EFF3F0',
    defaultImageUrl: '',
    illustrationPrompt:
      'Friendly pastel watercolor baby owl perched on a slender leafy twig with tiny soft sparkles, delicate sepia outlines, isolated on pure warm cream #FDFBF7 background, no text, no border.',
  },
  {
    month: 11,
    monthIndex: 10,
    name: 'November',
    shortName: 'Nov',
    korean: '11월',
    friendName: 'Dori the Scarf Hedgehog',
    subtitle: 'Warm knits & grateful lists',
    accentHex: '#B07058',
    softHex: '#F7ECE6',
    weekendSunHex: '#FCEEF0',
    weekendSatHex: '#F0F3F7',
    defaultImageUrl: '',
    illustrationPrompt:
      'Cute pastel watercolor hedgehog wearing a striped terracotta knitted scarf with a tiny floating heart and sparkles, soft coloured-pencil texture, isolated on pure warm cream #FDFBF7 background, no text, no frame.',
  },
  {
    month: 12,
    monthIndex: 11,
    name: 'December',
    shortName: 'Dec',
    korean: '12월',
    friendName: 'Nuri the Snowy Polar Bear',
    subtitle: 'Soft lights & peaceful endings',
    accentHex: '#6F869B',
    softHex: '#EBF1F6',
    weekendSunHex: '#FBEFF1',
    weekendSatHex: '#ECF3F9',
    defaultImageUrl: '',
    illustrationPrompt:
      'Sweet pastel watercolor baby polar bear sitting happily in gentle falling snowflakes, delicate soft blue-grey shading, isolated on pure warm cream #FDFBF7 background, no text, no frame.',
  },
];

export interface CalendarCell {
  day: number | null;
  dayOfWeek: number; // 0=Sun..6=Sat
}

/**
 * Pure code-calculated calendar matrix for any year/month (Sunday-start).
 * Guarantees accurate day counts (e.g. Feb 2027 = 28, Sep 2027 = 30).
 */
export function buildMonthGrid(year: number, monthIndex: number): CalendarCell[][] {
  const firstDay = new Date(year, monthIndex, 1).getDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const flat: CalendarCell[] = [];
  for (let i = 0; i < firstDay; i += 1) {
    flat.push({ day: null, dayOfWeek: i });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    flat.push({ day: d, dayOfWeek: (firstDay + d - 1) % 7 });
  }
  while (flat.length % 7 !== 0) {
    flat.push({ day: null, dayOfWeek: flat.length % 7 });
  }

  const weeks: CalendarCell[][] = [];
  for (let i = 0; i < flat.length; i += 7) {
    weeks.push(flat.slice(i, i + 7));
  }
  return weeks;
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function getMonthIllustration(
  month: number,
  customMap?: Record<number, string>
): string {
  const override = customMap?.[month];
  if (override && override.trim().length > 0) return override;
  return '';
}
