# NextStep

A simple job application tracker that runs entirely in your browser.
No account, no server, no install. Your data stays on your device.

![NextStep desktop view](screenshots/desktop.png)

## Screenshots

| Add an application | Dark mode | Mobile |
| --- | --- | --- |
| ![Add application form](screenshots/add-form.png) | ![Dark mode](screenshots/dark.png) | ![Mobile layout](screenshots/mobile.png) |

The screenshots use the built-in sample data (made-up companies).

## Features

- **Add, edit and delete** job applications (with an undo after deleting)
- **Track status**: Applied, Assessment, Interview, Offer, Rejected, Withdrawn. Change it straight from the list.
- **Save the details**: company, role, date applied, job link, location, contact, notes
- **Follow-up reminders**: set a follow-up date; due and overdue follow-ups appear at the top until you mark them done
- **Search and filter**: search across company, role, location, contact and notes; filter by status or by "follow-up due"; sort by date applied, follow-up date, company or last update
- **Export to CSV**: download your list (or just the filtered view) to open in Excel or Google Sheets
- **Works on desktop and mobile**, with automatic light and dark mode
- **Saves in the browser** using `localStorage`, and stays in sync across open tabs

## Tech stack

- HTML5 (including the native `<dialog>` element for forms)
- CSS3 (CSS Grid, Flexbox, custom properties, media queries for mobile and dark mode)
- Vanilla JavaScript (ES2020), no frameworks and no dependencies
- Browser `localStorage` for saving data
- `Blob` and `URL.createObjectURL` for the CSV download

There is no build step. The whole app is three files.

## Getting started

### Option 1: open the file

1. Download this repository (green **Code** button → **Download ZIP**) and unzip it.
2. Double-click `index.html` to open it in your browser.

### Option 2: run a local server (recommended)

Some browsers limit `localStorage` for pages opened straight from a file. A tiny local server avoids that.

```bash
git clone https://github.com/yashrajtokas/nextstep.git
cd nextstep

# Python 3 (macOS and most Linux systems have it already)
python3 -m http.server 8000

# or, with Node.js
npx serve .
```

Then open <http://localhost:8000> in your browser.

### Option 3: host it free on GitHub Pages

1. In your copy of the repository, go to **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, then **Save**.
3. After a minute, the app is live at `https://<your-username>.github.io/nextstep/`.

## How to use it

1. Click **Add application** (or press `n`) and fill in the company and role. Everything else is optional.
2. Add a **Follow-up reminder** date if you want a nudge to check in with the recruiter.
3. Change the status from the coloured pill on each row as you move through the process.
4. Use the search box (press `/` to jump to it), the status tabs and the sort menu to find things quickly.
5. Click **Export CSV** to download a backup or share your list.

New here? Click **Try with sample data** on the empty screen to see how it looks with a few made-up applications.

## Your data

- Everything is saved in your browser's `localStorage` under the key `nextstep.applications.v1`.
- Nothing is sent anywhere. There is no backend and no tracking.
- Data is tied to one browser on one device. Clearing your browser data, or using a private window, will remove it. **Export a CSV regularly as a backup.**

## CSV format

The export has these columns:

`Company, Role, Status, Date Applied, Location, Job Link, Contact, Follow-up Date, Notes, Created, Last Updated`

Dates are written as `YYYY-MM-DD`. The file is UTF-8 with a byte-order mark so Excel shows all characters correctly. Cells that start with `=`, `+`, `-` or `@` are prefixed with `'` so spreadsheet apps don't run them as formulas.

## Project structure

```
nextstep/
├── index.html   # page layout, form and dialogs
├── styles.css   # styling, mobile layout and dark mode
├── app.js       # app logic: storage, filtering, reminders, CSV export
├── screenshots/ # images used in this README
├── README.md
└── LICENSE
```

## Browser support

Works in current versions of Chrome, Edge, Firefox and Safari (desktop and mobile).

## License

[MIT](LICENSE)
