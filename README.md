# Personal Link Hub

A lightweight link-in-bio page in plain HTML, CSS and vanilla JavaScript.
No frameworks, no build step, no external requests.

```
index.html          content: profile, link sections, social icons
style.css           design: all colours, sizes and spacing are variables at the top
script.js           small enhancements (new-tab links, fade-in); the page works without it
assets/
├── profile/        profile.jpg (your photo, also the browser-tab icon)
├── icons/          white SVG icons (Font Awesome Free)
└── images/         texture.png (background speckle)
```

## Run it locally

- **Quickest:** double-click `index.html`. It opens in your browser and everything works.
- **With auto-reload while you edit (VS Code):** install the *Live Server* extension,
  then right-click `index.html` and choose **Open with Live Server**.
- **Any local server:** in this folder run `python -m http.server 8000`
  and open <http://localhost:8000>.

To publish, upload the whole folder to any static host (GitHub Pages, Netlify, Cloudflare Pages, …).

## Customize

| What | Where |
|---|---|
| Photo (and tab icon) | Overwrite `assets/profile/profile.jpg` with a square photo, about 240×240 px. Keep it small (under ~50 KB; [squoosh.app](https://squoosh.app) helps). |
| Name, bio, tab title | `index.html`: the `PROFILE` block and the `EDIT` lines in `<head>` |
| Links and sections | `index.html`: the `LINKS` block. Copy an `<li>` for a new link, a `<section>` for a new group. |
| Social icons | `index.html`: the `SOCIAL ICONS` block |
| Colours, fonts, sizes, spacing | `style.css`: the variables in `:root` (phone sizes are in the `@media (max-width: 480px)` block below it) |
| Space between cards | `style.css`: `--link-gap` (the reference stacks cards flush; try `0.6rem`) |
| New-tab links, fade-in | `script.js`: `SETTINGS` at the top |

### Adding an icon

1. Download an SVG, for example from [fontawesome.com/icons](https://fontawesome.com/search?ic=free) (Free) or [simpleicons.org](https://simpleicons.org).
2. Open it in VS Code and add `fill="#fff"` to the `<svg …>` tag. Icons are shown as images,
   so they can't pick up the text colour from CSS.
3. Save it in `assets/icons/` and point a link's `<img src="assets/icons/your-icon.svg">` at it.

Spare icons already included: `twitch`, `graduation-cap`, `gamepad`, `gear`, `link`.

## Credits

Icons: [Font Awesome Free](https://fontawesome.com) (CC BY 4.0). The licence notice is kept inside each SVG file.
