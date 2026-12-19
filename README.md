# shen.id

Jay Shen’s personal site, built with Astro and deployed to Cloudflare Pages.
The homepage is a miniature Jiangnan canal house rendered in Three.js. The computer opens
GitHub, the cassette player copies the IPA source URL, the open notebook
leads to the blog, and the mailbox opens the contact form. Each destination
also has an HTML link or button.

Drag with one finger or the left mouse button to orbit at any zoom level.
Zoom with the wheel, a pinch, or the magnifier. In close-up, pan with two
fingers, Shift-drag, right-drag, or turn on Pan mode for one-finger panning.
Tap the cat logo to fold the links away. Tap the cat on the porch to wake it.

Tap the switch to change the lighting, or drag it through sunset. The left
and right arrows select day and night when the switch has focus. The light
setting follows you between pages. The house pauses while you read and
resumes at the same angle when you return. On reload the tab can briefly
reuse the last camera view while WebGL starts.

With the house focused, use the arrow keys to rotate, Shift and the arrow
keys to pan, `+` and `-` to zoom, `Home` or `Esc` to reset the view, and
`C` to wake the cat. The animation starts
paused when the device requests reduced motion. Without WebGL 2 the page
uses still views with the same links and day and night switch. With scripts
disabled, the daylight view has direct links to GitHub, the blog and the IPA source.

## Commands

Use Node.js 22.12 or later.

```sh
npm install
npm run dev
npm run build
```

Pushing `main` deploys the site through Cloudflare Pages.

## Write a blog post

Save a Markdown file in [src/content/blog](src/content/blog). For example,
`src/content/blog/first-post.md` becomes `/blog/first-post/`. A plain
`# First post` heading and a paragraph are enough. Astro uses the filename
if there's no title or heading.

For a dated post, add optional fields at the very top of the file.

```md
---
title: First post
date: 2026-12-19
description: A short summary for the blog and RSS feed.
draft: true
---

Write the post here in **Markdown**.
```

- Omit `draft` or set it to `false` to publish. Drafts stay out of the blog,
  the generated pages, the sitemap and the feed. Git still tracks the file.
- Use `YYYY-MM-DD` dates. Dated posts appear newest first, followed by
  undated posts in alphabetical order.
- The blog lists each post with its date and optional description. To add a
  thumbnail on hover and keyboard focus, set `cover: /covers/example.webp`.
  The optional
  `nightCover: /covers/example-night.webp` fades in as the light changes.
  Keep the framing the same for both images. Paths start at `public/`.
- On wide screens, posts with three or more `##` headings have a table of
  contents in the margin.
- Subfolders work. Add an image beside a post with `![Alt text](./photo.jpg)`.
- Run `npm run dev` and open `/blog/` to preview. The next build updates
  the index, each article and [the RSS feed](https://shen.id/blog/rss.xml).
- [Hello, World!](src/content/blog/hello-world.md)
  is the starter post. Edit it or delete it like any other post.
- Run `npm run check:blog` to test publishing with temporary Markdown files.
  The browser checks use Chromium from `npx playwright install chromium`.

The river illustration in `public/river.webp` and `public/river-night.webp`
is pre-rendered. To regenerate the two exposures after editing the landscape,
run `node artwork/river.mjs`. The boat and its reflection are animated in
`src/components/Riverside.astro` and stay still in reduced motion mode.

## House artwork

The normal Astro build uses the files in `public/`. The browser generates
the model from `src/house/index.ts` and its room, garden and street modules.
The materials sample two sets of lighting stored in `public/light.webp`.
The canal in `src/house/water.ts` uses a second camera to reflect the house.
The reflection updates when you move the camera, change the light or highlight
a link. Ripples and the carp continue moving between those updates.
The camera and the HTML labels share a projection in `src/scripts/guide.ts`.
`src/house/breeze.ts` uses the actual turn speed to bend the willow and
bamboo. The leaf sockets share joint positions with their stems. The motion
control also freezes the foliage, and reduced motion starts with it paused.
The curves in `src/house/monogram.ts` define the Porch cat mark in the header,
contact form, favicon and raised enamel sign beside the door. The garden
screen uses the ink drawing in `src/house/plum.svg` behind a carved grille.
The alternate SVG studies in `artwork/logos/` stay out of the site build.

After changing the geometry, material assignments or lamps, rebake the light
map. After changing the lighting, shaders or initial view, capture the stills
and link preview. Run these from the project root.

```sh
npm run bake:house
npx playwright install chromium
npm run capture:house
npm run check:home
```

- The bake generates `light.webp` and `favicon.svg` in `public/`. It uses a
  C++17 compiler (`c++` or `$CXX`) and writes intermediates under
  `output/house/`. Use `npm run bake:house -- 8` for a quick test.
  Run the default 176-sample bake before publishing.
- Capture renders `house.webp`, `house-small.webp`, `night.webp` and
  `share.jpg` into `public/` in a local Chromium preview. It also regenerates
  both `lamplight` thumbnails from the same camera position in the house.
- The homepage check type-checks the code, rebuilds the site and exercises
  the live and still versions in Chromium. It mocks Turnstile, message
  delivery, the clipboard and outbound navigation.

## IPA repository

The AltStore/Feather-compatible source is stored at `public/repo.json` and is
published at <https://shen.id/repo.json>. IPA binaries stay on their upstream
release hosts; this repository serves the source metadata, icons, and
screenshots.

`.github/workflows/update-ipa-repo.yml` checks uYouEnhanced, Hop, and Flappy
Bird every six hours. When an upstream IPA changes, the updater verifies its
bundle metadata and SHA-256, updates the source, and commits the result so
Cloudflare Pages redeploys it. A weekly full verification also catches assets
that upstream maintainers replace without changing their download URL.

```sh
python3 scripts/update_ipa_repo.py
```

## Contact form

The contact form lives in an overlay on the index page. It is protected by Cloudflare Turnstile and posts to <https://contact.shen.id>, backed by the `shen-contact` Worker. It sends to a private Fastmail inbox. The inbox address and Fastmail API token are stored as Worker secrets, not in the website source.

```sh
npm run check:contact
npm run deploy:contact
```

The Worker requires `FASTMAIL_API_TOKEN` and `CONTACT_TO_EMAIL` secrets.
