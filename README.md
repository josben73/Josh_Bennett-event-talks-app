# BigQuery Release Radar 🚀

A highly polished web application featuring a Python Flask backend and a modern glassmorphic HTML/CSS/JavaScript dashboard. The application connects directly to the official Google Cloud BigQuery RSS/Atom XML feed, processes release notes into categorical tags, and equips developers with a custom tweet draft generator to share updates to X (formerly Twitter) instantly.

---

## 📸 Core Features

*   **Real-time RSS/Atom Feed Parsing**: Fetches the official feed from Google Cloud, resolves generic dates into human-readable titles, cleans raw HTML tags, and classifies updates into tags (`Feature`, `Update`, `Fix`, `Deprecation`).
*   **Modern Glassmorphism Design System**: Tailored using CSS variables with a deep cyber-obsidian palette, smooth gradient buttons, custom scrollbars, and active state animations.
*   **Clientside Search & Filter**: Real-time fuzzy text searching across card titles or content, paired with category tab filter switches.
*   **Dynamic Tweet Share System**:
    *   Uses a native `<dialog>` element styled with visual blur backdrops.
    *   Features style templates ("News Update", "Big Announcement", "Quick Insight", "Tech Deep-dive") to instantly reformat tweets.
    *   Calculates a live 280-character limit with yellow/red warning alerts.
    *   Renders a live **Mock X Tweet Preview** highlighting hashtags and links.
    *   Utilizes X Web Intent redirection for secure sharing.
*   **Robust Fallback Handling**: Implements a coordinate-based dialog click listener to ensure light-dismiss behavior (closing when clicking the backdrop) is supported across all browsers (including Safari).

---

## 🛠️ Technology Stack

*   **Backend**: Python, Flask, requests, feedparser, BeautifulSoup4
*   **Frontend**: Semantic HTML5, Vanilla CSS, Clientside JavaScript

---

## 📂 Project Structure

```text
bigquery_release_notes/
│
├── app.py                 # Flask server, feed fetching, and content processing
├── README.md              # Project documentation
├── .gitignore             # Standard Python ignore rules
├── venv/                  # Python virtual environment (dependencies)
│
├── templates/
│   └── index.html         # Application layout and Tweet Dialog modal structure
│
└── static/
    ├── css/
    │   └── style.css      # Custom stylesheet (dark mode, glassmorphic layout, skeleton animations)
    └── js/
        └── app.js         # Search/Filter handlers, X draft preview, and dialog controls
```

---

## 🚀 Quick Start Guide

Follow these steps to run the application locally on your Mac:

### 1. Open Terminal in Project Directory
```bash
cd /Volumes/Home/joshx/bigquery_release_notes
```

### 2. Activate the Virtual Environment
```bash
source venv/bin/activate
```

### 3. Start the Flask App
```bash
python3 app.py
```
*The server will start locally on port `5001`.*

### 4. Access the Radar
Open your browser and navigate to:
**[http://localhost:5001](http://localhost:5001)**

---

## 📦 Committing and Contributing

To push any new updates or edits to your repository:
```bash
git add .
git commit -m "Update message"
git push
```
