/**
 * The month card on the landing page: one Peace Love & Compost planting guide
 * for each month. Katy approved the texts on 2026-12-23
 * (openspec/changes/seed-organizer-plc-pivot/design.md, "Month card content").
 * The pictures are copies of the blog's covers, kept in `public/plc`.
 */

export interface MonthGuide {
  month: string;
  title: string;
  text: string;
  /** Path on peaceloveandcompost.com. */
  path: string;
  image: string;
  alt: string;
}

interface MonthEntry {
  month: string;
  text: string;
  alt: string;
  /** Only when the guide's address breaks the usual pattern. */
  path?: string;
}

const ENTRIES: MonthEntry[] = [
  {
    month: "January",
    text: "Cool-season crops to plant from mid-month, plus frost dates and tomatoes to start indoors.",
    alt: "Painted illustration of onions growing in soil, with one pulled up beside them",
  },
  {
    month: "February",
    text: "Potatoes and nearly every cool-season crop, plus frost dates and seeds to start indoors.",
    alt: "Painted illustration of a flowering potato plant with potatoes at its roots",
  },
  {
    month: "March",
    text: "Beans, corn, squash and tomato plants from the second week, plus one last round of lettuce.",
    alt: "Painted illustration of young bean plants in flower",
  },
  {
    month: "April",
    text: "Nearly every warm-season vegetable, plus when to stop planting tomatoes.",
    alt: "Painted illustration of pole beans climbing a string",
  },
  {
    month: "May",
    text: "Okra, melons, sweet potatoes and other crops that love heat, plus when to start fall tomatoes.",
    alt: "Painted illustration of an okra plant with yellow flowers",
  },
  {
    month: "June",
    text: "Okra, Southern peas and sweet potatoes for the heat, plus fall tomatoes to start indoors.",
    alt: "Painted illustration of okra pods and a yellow flower on the plant",
  },
  {
    month: "July",
    text: "What you can still plant in the heat, plus when to set out tomatoes and peppers for fall.",
    alt: "A bowl of fresh basil with two small tomatoes",
    path: "/what-im-doing-in-my-central-texas-garden-in-july/",
  },
  {
    month: "August",
    text: "Fall tomatoes and peppers early in the month, then beans, cucumbers and squash.",
    alt: "Painted illustration of a young tomato plant with flowers and green tomatoes",
  },
  {
    month: "September",
    text: "The last beans and cucumbers, then broccoli, carrots and kale from mid-month.",
    alt: "Painted illustration of a bush bean plant beside a pile of picked beans",
  },
  {
    month: "October",
    text: "Almost every cool-season vegetable, plus garlic, onion seed and first frost dates.",
    alt: "Painted illustration of a head of broccoli on the plant",
  },
  {
    month: "November",
    text: "Lettuce, spinach and radishes all month, plus what to plant by mid-month and frost dates.",
    alt: "Painted illustration of green and red lettuce",
  },
  {
    month: "December",
    text: "The few cool-season crops still worth sowing, plus frost dates and seeds to order for spring.",
    alt: "Painted illustration of freshly pulled beets",
  },
];

export const MONTH_GUIDES: MonthGuide[] = ENTRIES.map(
  ({ month, text, alt, path }) => {
    const slug = month.toLowerCase();
    return {
      month,
      title: `What to plant in ${month} in Central Texas`,
      text,
      alt,
      image: `/plc/${slug}.jpg`,
      path: path ?? `/what-to-plant-in-${slug}-central-texas/`,
    };
  },
);

/** The guide for the month it is in Central Texas at `date`. */
export function guideForDate(date: Date): MonthGuide {
  const month = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago",
      month: "numeric",
    }).format(date),
  );
  return MONTH_GUIDES[month - 1];
}
