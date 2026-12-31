---
name: create-course
description: Create a visual, self-contained HTML course that teaches a codebase flow, a system or a technical topic, with real photos and SVG diagrams in every module. Use when asked to write, make or update a course, a lesson, a tutorial or a learning guide, or to explain a topic visually.
---

# Create a visual course

The reader is a visual learner. Each module starts with a picture: a real photo or a diagram. The text under it adds detail. A module with only text is not done.

## 1. Research first

- Read the code, ADRs, docs and issues the course covers. Cite file paths, commits, ADRs and issue keys.
- Note the commit and date the course describes. Say when the local branch differs from the main branch.
- Quote sources exactly. When you put the "why" together from several sources, say that the synthesis is yours.
- Follow the repository's rules on data: no real customer names, IDs or secrets. Mark made-up example values as examples in the footer.

## 2. Find the pictures

- Search the repository for real photos and screenshots of the topic: `fd -e jpg -e jpeg -e png -e svg`, then `rg -il <topic>` on the paths. Good sources are installation guides, docs, `public/` folders and Storybook assets.
- Look at the candidates before you use them. Make a contact sheet: `montage -label '%f' *.jpg -tile 4x -geometry 300x300+4+4 sheet.png`, then read it.
- Keep photos that show the real thing: hardware, the screen a user sees, a label. Crop close-ups when a detail matters (for example a serial on a label).
- Resize and compress into `<course-dir>/img/`: `magick in.png -auto-orient -resize 900x900\> -strip -quality 72 img/name.jpg`.
- Use one example value (a serial, an ID) through the whole course. Prefer the value shown in a photo.

## 3. Plan one picture per module

Choose the diagram type from what the module teaches:

| The module teaches | Diagram |
| --- | --- |
| Names and how they map | Nested boxes on the left, fields on the right, linked by curves |
| Who does what, in order | Swimlane: one lane per actor |
| A decision | Decision tree with diamonds; colour each outcome |
| Timing | Timeline with dots; mark the important run |
| A window or range | Two bars on a time axis: normal case and edge case |
| A data transform | Pipeline of boxes with a worked number in each box |
| Fan-out | One box to several boxes |
| Many consumers | Hub: the shared thing in the centre, consumers around it |
| The whole system | Map with lanes, and numbered red pins that match a table of problems |
| A change or refactor | Before and after, side by side |

Also add:

- A hero photo and a "course in N steps" box at the top.
- A worked example with real numbers wherever there is a formula.
- A quiz at the end that tests what the diagrams show.

## 4. Write the course

- Copy `assets/template.html` to `<course-dir>/course.src.html` and fill it in. Keep text in ASD-STE100: short sentences, active voice.
- Draw diagrams as inline SVG with the classes from `assets/course.css`. Never hard-code colours: the classes follow light and dark mode.
- Give every SVG `role="img"` and an `aria-label` that says what it shows. Give every photo an `alt`.
- Put each diagram in `<figure class="diagram">` with a `<figcaption>` that says how to read it.
- Put long code in `<details>` under the diagram.
- In SVG text, keep labels short. Long text does not wrap, and it runs past its box.

## 5. Build one file

Inline the CSS and the images so the course opens anywhere:

```sh
python3 -I <skill-dir>/scripts/build.py <course-dir>/course.src.html <skill-dir>/assets/course.css <course-dir>/img <course-dir>/<name>.html
```

The script fails if an image in `img/` is missing.

When you update an existing course, keep a copy of the old version as `<name>.v1.html` first.

## 6. Check it in a browser

Render the page and look at every part of it. Do not skip this: SVG overflow shows only when the page is rendered.

```sh
chromium --headless --no-sandbox --disable-gpu --hide-scrollbars --window-size=1100,14000 --screenshot=full.png file://<course-dir>/<name>.html
for i in $(seq 0 13); do magick full.png -crop 1100x1000+0+$((i*1000)) +repage part-$i.png; done
```

- Read each part. Fix text that runs past a box, crowded labels and overflowing cards. Then build and check again.
- Check dark mode once: add `--force-dark-mode --blink-settings=preferredColorScheme=0`.

## 7. Deliver

- Save courses in `~/courses/<topic>/` unless the person names a place.
- If the artifact server is configured, deliver the HTML and one or two section screenshots there. Share the links in chat. Otherwise, give the local file paths.
- Say what you added, what you checked, and which values are only examples.
