/*
 * Chapter calendar settings. This is the only file you need to edit.
 * After changing it, commit the file and the live site updates within a few minutes.
 */
window.CALENDAR_CONFIG = {
  // Shown at the top of the app.
  chapterName: "Theta Chi",
  // Your Greek letters, e.g. "ΣΧ". Leave empty to show a calendar icon instead.
  letters: "ΘΧ",
  tagline: "Gamma Rho Chapter calendar",
  // Name under the icon on people's home screens (keep it short, about 12 characters).
  appName: "ΘΧ Calendar",

  // Your chapter colors (hex). The app keeps text readable whatever you pick.
  brandColor: "#ba0c2f",
  accentColor: "#ffffff",

  // From Google Calendar: Settings → your chapter calendar → "Integrate calendar" → Calendar ID.
  // Leave empty to show sample events.
  googleCalendarId: "efa5d2f58201e39f2da87fea0562db839bf8a1df9981d3279b5a62f3740f9522@group.calendar.google.com",

  // Optional but recommended: a browser API key for the Google Calendar API (see README).
  // Without it the app falls back to Google's standard embedded calendar.
  googleApiKey: "AIzaSyBJplcsFy0TcklTa-OsDsTSbQ-4eysbkTA",

  // Time zone events are shown in, e.g. "America/Chicago". Empty = the viewer's phone setting.
  timeZone: "America/New_York",

  // 0 = weeks start on Sunday, 1 = Monday.
  weekStartsOn: 0,

  // Events whose title or description contain this word get a badge (e.g. "Chapter meeting (mandatory)").
  highlightWord: "mandatory",

  // Where exec board members go to add or change events.
  editUrl: "https://calendar.google.com/calendar/r"
};
