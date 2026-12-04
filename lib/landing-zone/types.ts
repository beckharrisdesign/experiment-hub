/** One event as the model returns it (design D2). */
export interface CalendarEvent {
  title: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM, 24-hour, or null when the PDF gives no time */
  start: string | null;
  /** HH:MM, 24-hour, or null */
  end: string | null;
  allDay: boolean;
}

/** An event row on the page: editable, and ticked to export. */
export interface EventRow extends CalendarEvent {
  id: string;
  ticked: boolean;
}
