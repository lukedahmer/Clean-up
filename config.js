/*
 * Chapter calendar settings. This is the only file you need to edit.
 * After changing it, commit the file and the live site updates within a few minutes.
 */
window.CALENDAR_CONFIG = {
  // Shown at the top of the app.
  chapterName: "Chapter Calendar",
  // Your Greek letters, e.g. "ΣΧ". Leave empty to show a calendar icon instead.
  letters: "",
  tagline: "Chapter events",

  // Your chapter colors (hex). The app keeps text readable whatever you pick.
  brandColor: "#9b1b30",
  accentColor: "#f2c14e",

  // From Google Calendar: Settings → your chapter calendar → "Integrate calendar" → Calendar ID.
  // Leave empty to show sample events.
  googleCalendarId: "",

  // Optional but recommended: a browser API key for the Google Calendar API (see README).
  // Without it the app falls back to Google's standard embedded calendar.
  googleApiKey: "",

  // Time zone events are shown in, e.g. "America/Chicago". Empty = the viewer's phone setting.
  timeZone: "",

  // 0 = weeks start on Sunday, 1 = Monday.
  weekStartsOn: 0,

  // Events whose title or description contain this word get a badge (e.g. "Chapter meeting (mandatory)").
  highlightWord: "mandatory",

  // Where exec board members go to add or change events.
  editUrl: "https://calendar.google.com/calendar/r"
};
