# Wahib Ejaz, portfolio

Live at https://wahibejaz.vercel.app

One red thread connects the five parts of my work: finding clients, writing, social media, web development and digital products. The thread is a real 3D cord. It passes behind the project clips and my photo, becomes the bar in the chart, holds up the guides and ends as the underline of my email address.

Plain HTML, CSS and JavaScript, with three.js for the thread. There is no build step.

## Run it

```
python3 -m http.server
```

Then open http://localhost:8000. Opening the file directly will not work, because browsers block JavaScript modules from `file://`.

## Files

- `index.html` has all the text and links
- `styles.css` has the layout. Colours, spacing and fonts are variables at the top
- `js/main.js` plays the clips on screen, copies the email and loads the thread
- `js/thread.js` draws the thread. `route()` holds the points it passes through, measured from the page
- `js/three.js` is a trimmed copy of three.js (MIT License)
- `blog` has one page per article
- `video` and `images` hold the project clips, guide covers and photo

## How the thread works

1. `route()` lists points in page pixels. Each one also has a depth: below 0 is behind the page, above 0 is in front.
2. `buildCord()` turns the points into a smooth curve and wraps three twisted strands around it.
3. Every clip and the photo get an invisible copy in the 3D scene. The cord disappears behind them where its depth is below 0.
4. The canvas moves with the scroll in the same frame as the drawing, so the cord stays locked to the page.

It only draws while something changes, to save battery. If the browser has no WebGL, the page works without the thread. If the visitor asks for less motion, the thread is shown fully drawn and the clips do not autoplay.

Fonts are Sofia Sans and Sofia Sans Extra Condensed, under the SIL Open Font License.
