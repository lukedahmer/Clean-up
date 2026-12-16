# Chapter calendar

A calendar app for the chapter. Members open one link (pin it in the group chat announcements), see what's coming up, and can add it to their home screen so it works like an app. Only the exec board can change events.

## How it works

- **Events live in a Google Calendar.** The exec board adds and edits events there, using the Google Calendar app they already have on their phones.
- **Google controls who can edit.** The calendar is public as *view only*. Only people you add by email (you and the exec board) can make changes. Members never need to sign in to anything.
- **This app shows those events.** It's a website hosted free on GitHub Pages, branded with the chapter's name and colors. Members can install it from Safari or Chrome. There's nothing to download from an app store.
- **Members can also subscribe.** One tap puts every chapter event in their own calendar app, with their normal reminders.

Until you connect a calendar, the app shows sample events so you can see how it looks.

---

## One-time setup (about 20 minutes)

### 1. Make a separate Google Calendar for the chapter

Use a **new** calendar, not your personal one, because this one will be public.

1. On a computer, open [calendar.google.com](https://calendar.google.com).
2. In the left sidebar, next to **Other calendars**, click **+** → **Create new calendar**.
3. Name it (for example, the chapter's name) and set the time zone. Click **Create calendar**.

> If you use a school Google account and the sharing options below are greyed out, your school blocks public calendars. Make the calendar from a personal Gmail account instead.

### 2. Make it view-only for everyone

1. In the left sidebar, hover over the new calendar → **⋮** → **Settings and sharing**.
2. Under **Access permissions for events**, tick **Make available to public**, and set it to **See all event details**.

Anyone with the link can now *see* events, and nobody can change them yet.

### 3. Give the exec board edit access

On the same settings page, under **Share with specific people or groups**:

1. Click **Add people and groups** and enter each exec board member's email.
2. Set the permission to **Make changes to events**. If someone should also be able to add or remove exec board members, use **Make changes and manage sharing**.
3. Click **Send**. They'll get an email, and the calendar appears in their Google Calendar app.

When officers change at elections, remove the old ones here and add the new ones.

### 4. Copy the Calendar ID

On the same settings page, scroll to **Integrate calendar** and copy the **Calendar ID**. It looks like `c_1a2b3c…@group.calendar.google.com`.

### 5. Create an API key (recommended)

The key lets the app show events in its own design: the "Next up" card, the month view, and countdowns. Without a key, the app falls back to Google's plain embedded calendar.

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and sign in. Accept the terms if asked.
2. At the top, click the project picker → **New project**. Name it `Chapter calendar` → **Create**, then select it.
3. Open the [Google Calendar API page](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com) → **Enable**.
4. Go to **APIs & Services → Credentials** → **Create credentials** → **API key**. Copy the key.
5. Click the key's name to lock it down. Both settings matter, because the key is visible in the site's code:
   - **Application restrictions:** **Websites**, then add `https://lukedahmer.github.io/*`
   - **API restrictions:** **Restrict key**, then tick only **Google Calendar API**
   - Click **Save**.

It's free. The free allowance is far more than a chapter will ever use.

### 6. Put the ID (and key) in `config.js`

On GitHub, open `config.js`, click the pencil icon, and fill in:

```js
chapterName: "Your chapter name",
letters: "ΣΧ",                 // your Greek letters, or "" for a calendar icon
brandColor: "#9b1b30",         // chapter colors
accentColor: "#f2c14e",
googleCalendarId: "c_…@group.calendar.google.com",
googleApiKey: "AIza…",
timeZone: "America/New_York",
```

Click **Commit changes**. You can also just send these to Claude and it will fill them in, including new icons with your letters.

### 7. Turn on the website (GitHub Pages)

1. In this repo on GitHub, go to **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**. Pick the branch holding these files (normally `main`), folder **/ (root)**, then **Save**.
3. After a minute or two the page shows your link, for example `https://lukedahmer.github.io/Clean-up/`.

Tip: rename the repo first (**Settings → General → Repository name**, for example `chapter-calendar`) so the link reads better. If you rename it, the link changes, so update the API key's website restriction to match.

### 8. Share it

Pin the link in the group chat announcements. When members open it, the **Get the app** button walks them through adding it to their home screen:

- **iPhone:** open the link in **Safari** → Share button → **Add to Home Screen**
- **Android:** open the link in **Chrome** → **⋮** → **Add to Home screen** / **Install app**

If someone taps the link inside the chat app, they need to open it in Safari or Chrome first. In-app browsers can't install apps.

---

## Adding events (exec board)

Add events in Google Calendar as usual, on your phone or computer, on the chapter calendar. They show up in the app within seconds of the next refresh. The app refreshes when it's opened and every 10 minutes while open.

- **Location:** fill it in, and members get a **Directions** button.
- **Description:** links (sign-up forms, Venmo, etc.) become tappable.
- **Required events:** put `(mandatory)` in the title, e.g. `Chapter meeting (mandatory)`. The app hides that text and shows a **Mandatory** badge instead. To use a different word, change `highlightWord` in `config.js`.
- **Colors:** event colors you pick in Google Calendar show as colored dots in the app, so you can color-code socials, philanthropy, meetings and so on.
- **Repeating events:** weekly chapter meetings and similar work normally.

**Remember: the calendar is public.** Anyone with the link, or anyone who finds the calendar, can see event details. Keep door codes, private addresses and anything you wouldn't post publicly out of event descriptions. Share those in the group chat instead.

## Changing the look

Edit `config.js` (name, letters, tagline, colors) and commit. The home-screen icon and app name come from files that need regenerating after a name or color change. Ask Claude to do it, or run `node tools/brand.mjs` on a computer with Node and Playwright installed.

## Files

| File | What it is |
| --- | --- |
| `config.js` | All the settings. The only file you normally edit. |
| `index.html`, `styles.css`, `app.js` | The app itself |
| `manifest.webmanifest`, `icons/` | What makes it installable, and its home-screen icon |
| `sw.js` | Keeps the app opening when there's no signal. It shows the last events it loaded. |
| `tools/brand.mjs` | Regenerates the icons and app name from `config.js` |
