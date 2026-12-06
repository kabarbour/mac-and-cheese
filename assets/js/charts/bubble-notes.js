// Editable annotation copy for the bubble timeline.
// Moved out of website.py (BUBBLE_HIGHLIGHTS / YEAR_ANNOTATIONS) so wording
// changes never touch chart code. Use \n for line breaks: SVG text doesn't wrap.
// Tokens filled from the data: {start} {end} (year range), {count} {others} (titles
// in a note's year, all / all but one).

// Card header and footer. Draft wording: edit freely.
export const CARD = {
  title: 'Every 3-prong title, by year',
  sub: 'One circle per book, sized by Goodreads reviews and colored by genre.',
  foot: '3-prong titles in the dataset, {start}–{end}.',
};

// Book callouts. Keys must match the dataset title exactly.
export const HIGHLIGHTS = {
  'A Breath of Snow and Ashes': 'Outlander #6 (2005)\nAn early highly reviewed/popular 3-prong title',
  'Daughter of Smoke & Bone': 'Daughter of Smoke & Bone (2011)\nBreakout hit with 3-prong title',
  'A Court of Thorns and Roses': 'A Court of Thorns and Roses (2015)\nThe catalyst',
  'A Court of Mist and Fury': 'A Court of Mist and Fury (2016)\nACOTAR #2',
  'A Court of Wings and Ruin': 'A Court of Wings and Ruin (2017)\nACOTAR #3',
  'Children of Blood and Bone': 'Children of Blood and Bone (2018)',
  'My Year of Rest and Relaxation': 'My Year of Rest and Relaxation (2018)\nHighly rated 3-prong title outside of fantasy',
  'A Curse So Dark and Lonely': 'A Curse So Dark and Lonely (2019)',
  'A Court of Frost and Starlight': 'A Court of Frost and Starlight (2019)\nACOTAR #4, novella',
  'The Ballad of Songbirds and Snakes': 'Ballad of Songbirds & Snakes (2020)\nHunger Games prequel',
  'House of Earth and Blood': 'House of Earth and Blood (2020)\nCrescent City #1',
  'House of Sky and Breath': 'House of Sky and Breath (2022)\nCrescent City #2',
  'House of Flame and Shadow': 'House of Flame and Shadow (2024)\nCrescent City #3',
};

// Year-level notes, drawn on the opposite side from any book callout that year.
export const YEAR_NOTES = {
  2015: 'ACOTAR published.\n\n{others} other titles follow the\npattern, but ACOTAR\ndominates ratings entirely.',
  2018: "Era of 'successful\ncopycats' begins.\n\nAuthors besides SJM\nstart breaking through.",
  2020: 'COVID-19 lockdown\nreading boom.\n\nKU reports its\nbest month ever.',
  2021: 'A Court of Silver Flames\n(ACOTAR #5) is published,\nand this title breaks the pattern.\n\nMore titles, only a select\nfew gain real traction.',
  2022: 'Late-to-the-party era\nin full swing:\nmany unique titles,\nfew break out.',
  2023: 'The highest number of\nunique titles in the dataset.\n\nNone stand out significantly.',
  2024: '3-Prong titles begin declining.\nEarly signs of a waning trend?',
  2026: 'Incredible decline in titles.\n\nACOTAR #6, A Court of\nSplintered Harmony (Oct 2026).\nACOTAR #7, A Court of\nForgotten Melody (Jan 2027).',
};
