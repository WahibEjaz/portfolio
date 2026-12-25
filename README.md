# Wahib Ejaz, portfolio

Live at https://wahib-ejaz-portfolio.vercel.app

A dark, eight page portfolio: Home, About, Services, Projects, Experience, Blog, Guides and Contact.

The home page is a case board: pictures of my work pinned up around my photo and tied to it with thread. You can pick things up and move them. "Who's asking?" changes the order of the page for the person visiting, and every project opens in its own window.

One red thread runs through all of the pages. It is a real 3D cord that draws something different at the top of each page (a `</>` on Projects, a staircase on Experience, handwriting on Blog, an envelope on Contact), passes behind the project clips and my photo, holds up the guides, and ends as the underline of the link to the next page.

Plain HTML, CSS and JavaScript, with three.js for the thread. There is no build step.

## Run it

```
python3 -m http.server
```

Then open http://localhost:8000. Opening the file directly will not work, because browsers block JavaScript modules from `file://`.

## Files

- `index.html` is the home page. Every other page is a folder with its own `index.html`, such as `about/index.html`
- The header and footer are repeated in each page, so change them in every file
- `styles.css` has the layout. Colours, spacing and fonts are variables at the top
- `js/main.js` plays the clips on screen, opens the menu on phones, copies the email and loads the thread
- `js/board.js` is the board on the home page: picking things up, and the threads tied between them
- `js/home.js` handles "Who's asking?", the row of projects and the window each one opens in
- `js/thread.js` draws the thread. `route()` holds the points it passes through on each page
- `js/three.js` is a trimmed copy of three.js (MIT License)
- `blog` has the blog page and one file per article
- `video` and `images` hold the project clips, guide covers, photo, link preview pictures, and the 3D pictures of white objects and red thread, which were made in Blender
- `files` has my CV and two certificates as PDFs
- `404.html` is shown when an address is wrong
- `vercel.json` sets the hosting rules, and sends visitors from the old address, wahibejaz.vercel.app, to the new one. `robots.txt` and `sitemap.xml` are for search engines, so add new pages to the sitemap

## How the thread works

1. `route()` lists points in page pixels. Each one also has a depth: below 0 is behind the page, above 0 is in front.
2. `buildCord()` turns the points into a smooth curve and wraps three twisted strands around it.
3. Every clip, panel and the photo card get an invisible copy in the 3D scene. The cord disappears behind them where its depth is below 0.
4. The canvas moves with the scroll in the same frame as the drawing, so the cord stays locked to the page.

The threads on the board are separate. Each one is a chain of 22 points that falls, swings and pulls tight like string.

It only draws while something changes, and only the part of the cord near the screen, to save battery. If the browser has no WebGL, the page works without the thread. If the visitor asks for less motion, the thread is shown fully drawn and the clips do not autoplay.

The font is Hanken Grotesk (SIL Open Font License). Icons are from Phosphor (MIT License) and Simple Icons (CC0).
