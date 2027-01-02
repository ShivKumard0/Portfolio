How the pictures of the numbers piece are made. The site does not use this folder.
1. In an empty folder outside the project, with the site running, set PLAYWRIGHT to a playwright-core/index.mjs (and SITE if it is not http://127.0.0.1:5180/), then: node <bake>/masks.mjs
2. python <bake>/cushions.py; python <bake>/cushions.py phone; python -B <bake>/walls.py; node <bake>/hands.mjs 200   (whole0 to whole3 are the hands without the coins; pack.py takes the thumbs from them)
3. python -B <bake>/props.py parcels:200 beams:200 bin:144 coins:400 page:225 folder:225 plank:200   (rays per pixel; fewer is quicker and grainier)
   heap.py lets the offcuts fall into the bin; if it changes, put what spots.py prints into SAVED in dropPlan.ts.
4. python <bake>/pack.py <the metrics folder>   writes baked/desk.webp, baked/phone.webp and sheet.ts
5. Python needs numpy, scipy, numba and Pillow. Look at the four bays at 1536x700 and 390x844 afterwards.
