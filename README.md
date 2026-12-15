# Structural Mechanics (TTBC113): lecture notes

Faculty of Engineering and Applied Science, Uganda Martyrs University, Fort Portal Campus.
National Diploma in Building Construction, Year 1 Semester 1. 40 notional hours, 4 credit units. 8 sub-modules written to the competency matrix of the curriculum. Where a topic comes from the module learning outcomes or the UVTAB topic list rather than a separate row of the matrix, it is marked "LO".

The hours in the rows of the competency matrix add up to 46, while the curriculum states 40 notional hours. The notes follow the rows; adjust the time per sub-module to fit the timetable.

This folder is complete on its own: it can be copied, zipped, put on a flash disk or a web server without the other courses.

## Opening the notes

1. Unzip the folder anywhere (it needs no installation and no internet).
2. Open `index.html` in Chrome, Edge or Firefox. It lists every sub-module with its hours, a Page view link and a ready-made PDF.
3. Click a sub-module to open it as a slide deck.

## Presenting

- Keys: Space, the arrow keys, PageUp and PageDown. Home and End go to the first and last slide.
- The bar at the bottom has Home, the sub-module menu, a jump menu, Previous and Next, Page view, Full screen and PDF. In full screen it hides itself and comes back when the mouse is near the bottom edge.
- The last slide of each sub-module ("What next") opens the next one, so the whole module can be presented in one run.
- Tablets and phones: swipe left or right, or tap the left or right edge of the screen. In full screen, tap the middle to show the bar; round arrows appear in the bottom corners while it is hidden. Sliders, charts and quiz options do not change the slide.
- Page view shows the same sub-module as one scrolling page, easier to read on a phone.

## What is in each sub-module

- An introduction slide on why the topic matters, then the content in the order of the matrix.
- Worked examples with the solution hidden until "Show the solution" is clicked.
- Simulators: beam shear force and bending moment, section properties, truss member forces, friction on an incline, vibration, tensile test. 3D model: roof truss.
- "Why this matters" with a named real case and a "Research frontier" with recent verified papers summarised as Problem, Methods, Findings, and Future work and practice. Real cases include the Hyatt Regency walkway collapse, the Quebec Bridge, the Berkeley balcony collapse, the Millennium Bridge and Rana Plaza.
- Self-check questions with explanations, and APA 7 references with DOI or URL.

## PDF

Ready-made PDFs (one 16:9 slide per page) are in `pdf/` and linked from `index.html`. All worked solutions are open and the correct quiz answers are marked.

To make your own, press the PDF button (or Ctrl+P), choose Save as PDF, set margins to None or Default, and turn **Background graphics** on. Printing from Page view gives A4 pages instead. The notes open every solution, draw every simulator and 3D model and resize each slide before printing, so nothing is cut off; the deck returns to normal afterwards.

## Limits

- The 3D models are drawn in code, not scanned from real equipment. They need WebGL (any recent browser).
- Photos of real parts beside the 3D models load from Wikimedia Commons, so they need internet the first time. Without it the model still works and shows "Photo not available offline".
- Equipment values are typical catalogue values, not one manufacturer's. Check the datasheet of the equipment actually used.

## Files

- `index.html`: course home page.
- `notes/`: the sub-modules (`01.html` and so on).
- `pdf/`: ready-made PDFs.
- `assets/`: style, slide engine, simulators, 3D models, Roboto fonts, KaTeX and three.js.
