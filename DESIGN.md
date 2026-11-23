---
name: Koral
description: Worksheets become games; learning grows a shared class reef.
colors:
  harbour-navy: '#062c55'
  harbour-navy-hover: '#0b4f8a'
  lagoon-teal: '#0e7fa6'
  lagoon-teal-ink: '#0b6a8c'
  seafoam-mist: '#f3f7f9'
  surface: '#ffffff'
  raised: '#e8f0f4'
  active: '#dce7ed'
  border: '#d9e4ea'
  rule: '#e6eef2'
  control: '#a9bcc7'
  text: '#0b2440'
  muted: '#4a5d6e'
  aqua-wash: '#e6f8fb'
  positive: '#1d7350'
  negative: '#b4261f'
  pill-positive-bg: '#dcfae5'
  pill-positive-ink: '#04250e'
  pill-negative-bg: '#ffedea'
  pill-negative-ink: '#831c1e'
  pill-warning-bg: '#fff6dc'
  pill-warning-ink: '#7a4300'
  pill-neutral-bg: '#edf1f4'
  pill-neutral-ink: '#3f5061'
  on-navy-text: '#cfe0ee'
  on-navy-muted: '#9fc0d6'
  selection: '#cfeaf3'
  cover-coral: '#ff7f6e'
  cover-cyan: '#1fb5c9'
typography:
  headline:
    fontFamily: 'Instrument Sans, system-ui, -apple-system, Segoe UI, sans-serif'
    fontSize: '32px'
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: '-0.02em'
  title:
    fontFamily: 'Instrument Sans, system-ui, sans-serif'
    fontSize: '24px'
    fontWeight: 600
    lineHeight: 1.2
  section:
    fontFamily: 'Instrument Sans, system-ui, sans-serif'
    fontSize: '16px'
    fontWeight: 600
    lineHeight: 1.2
  body:
    fontFamily: 'Instrument Sans, system-ui, sans-serif'
    fontSize: '15px'
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: 'Instrument Sans, system-ui, sans-serif'
    fontSize: '14px'
    fontWeight: 600
    lineHeight: 1.2
  pill:
    fontFamily: 'Instrument Sans, system-ui, sans-serif'
    fontSize: '12px'
    fontWeight: 600
  quiz-prompt:
    fontFamily: 'Instrument Sans, system-ui, sans-serif'
    fontSize: '28px'
    fontWeight: 600
    lineHeight: 1.35
rounded:
  inner: '10px'
  quiz: '14px'
  card: '16px'
  pill: '999px'
spacing:
  xs: '4px'
  sm: '8px'
  md: '16px'
  lg: '20px'
  xl: '24px'
  column: '1100px'
components:
  button-primary:
    backgroundColor: '{colors.harbour-navy}'
    textColor: '{colors.surface}'
    rounded: '{rounded.pill}'
    padding: '0 16px'
    height: '36px'
  button-primary-hover:
    backgroundColor: '{colors.harbour-navy-hover}'
  button-secondary:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text}'
    rounded: '{rounded.pill}'
    padding: '0 16px'
    height: '36px'
  button-ghost:
    textColor: '{colors.text}'
    rounded: '{rounded.pill}'
    padding: '0 16px'
    height: '36px'
  button-ghost-hover:
    backgroundColor: '{colors.active}'
  card:
    backgroundColor: '{colors.surface}'
    rounded: '{rounded.card}'
  tile:
    backgroundColor: '{colors.raised}'
    rounded: '{rounded.card}'
    padding: '16px 20px'
  input:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text}'
    rounded: '{rounded.inner}'
    padding: '8px 12px'
    height: '40px'
  pill:
    backgroundColor: '{colors.pill-neutral-bg}'
    textColor: '{colors.pill-neutral-ink}'
    typography: '{typography.pill}'
    rounded: '{rounded.pill}'
    padding: '2px 10px'
  quiz-choice:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text}'
    rounded: '{rounded.quiz}'
    padding: '12px 16px'
    height: '64px'
---

# Design System: Koral

## Overview

**Creative North Star: "The Calm Harbour"**

Koral's app pages are the harbour: quiet, clear water where teachers and students tie up, read what's next
and set off. Colour and play live out at sea, in the games, the game covers and the class reef. The pages stay
calm so the sea can be loud: an off-white ground, white cards with hairline borders, one deep navy filled action
per area, and teal reserved for data and focus.

Density follows the reader. Teacher screens (class page, builder, results, insights) are scannable working
surfaces on a centred 1,100px column; student screens use the same calm materials with bigger targets, fewer
words and the ocean art doing the welcoming. When a student steps into a game, the whole screen turns harbour
navy and the white question card becomes the only light in the room.

**Key Characteristics:**

- Calm off-white ground, white cards, hairline borders, almost no shadow.
- One filled navy button per area; everything else is outline, ghost or text.
- Teal marks data, progress and focus, never decoration.
- Coral, cyan and sunshine yellow belong to the game covers and reef art, not to app chrome.
- Pill-shaped controls and softly rounded (16px) cards throughout.
- Bold sans headings; short, plain copy a grade 3 reader can follow.

## Colors

A cool, low-saturation harbour palette with a single deep navy anchor; bright sea colours are kept for the games.

### Primary

- **Deep Harbour Navy** (`harbour-navy`): the one filled action in an area (Play, Review, New game, Save), the
  selected class tab, the class-code tile, and the full-screen game player background. Hover deepens to
  **Harbour Navy Light** (`harbour-navy-hover`).

### Secondary

- **Lagoon Teal** (`lagoon-teal`): data and attention. Progress bars, the current quiz step, focus outlines on
  inputs, a switch's "on" card border, links. **Lagoon Teal Ink** (`lagoon-teal-ink`) is its text-safe shade.

### Tertiary

- **Cover Coral** (`cover-coral`) and **Cover Cyan** (`cover-cyan`): the game covers and reef art only (fish,
  targets, the quiz check mark). They give the sea its colour; they never fill app buttons or panels.

### Neutral

- **Seafoam Mist** (`seafoam-mist`): page ground everywhere outside games.
- **Surface** (`surface`): cards, inputs, dialogs, the quiz card.
- **Raised** (`raised`) and **Active** (`active`): tonal panels (stat tiles, coins, join-a-class) and hover or
  pressed backgrounds.
- **Border** (`border`), **Rule** (`rule`), **Control** (`control`): card edges, dividers, input and switch-off
  strokes, in rising contrast.
- **Text** (`text`) and **Muted** (`muted`): body copy and secondary copy.
- **Status pills**: positive, negative, warning and neutral pairs (`pill-*-bg` / `pill-*-ink`), plus
  **Positive** (`positive`) and **Negative** (`negative`) for right/wrong marks.

### Named Rules

**The One Filled Button Rule.** Each area of a screen has at most one Harbour Navy filled button. Every other
action is secondary (outline), ghost or text.

**The Sea Stays at Sea Rule.** Coral, cyan and yellow appear in game covers, the reef and inside games. App
chrome stays navy, teal and neutrals.

**The Strong Colours Rule.** The high-contrast reading option overrides only the neutral and status variables
(`:root[data-contrast='high']`); new colours must be variables so they follow it.

## Typography

**Display Font:** none (app screens keep titles at app size)
**Body Font:** Instrument Sans (with system-ui, -apple-system, Segoe UI, sans-serif)
**Reading option:** Lexend, swapped in through `--font` when a student turns on easy-to-read letters.

**Character:** one friendly, open sans in every role; hierarchy comes from size and weight, not a second face.

### Hierarchy

- **Headline** (700, 32px, 1.1, -0.02em): page greetings ("Hi, Ana", "Room 5") and the end-screen title.
- **Title** (600, 24px, 1.2): page titles on secondary pages.
- **Section** (600, 16px, 1.2): card and section headings ("Today's review", "Your coins").
- **Body** (400, 15px, 1.5): everything else; ledes 16px muted, at most 62ch.
- **Label** (600, 14px): buttons, tabs (500, 15px), field labels (500, 14px).
- **Pill** (600, 12px): status and count chips.
- **Quiz prompt** (600, 28px, 1.35): the question in the Quiz game; answers 20px.

### Named Rules

**The App-Size Title Rule.** Titles stay between 16px and 32px on app screens. Big type belongs to the games and the
signed-out landing page (headline 38-64px fluid, section titles 30-44px, row titles 26px, lede 17-19px).

**The Grade 3 Rule.** Student-facing copy is one or two short sentences; a heading never needs a sub-paragraph to
make sense.

## Layout

A centred 1,100px column on a 12-column grid (77px columns, 16px gutters): four stat tiles span three columns
each; the student home splits 9 + 3 (games and reef left, coins and join-a-class right). Teacher screens add a
248px sidebar listing classes, with a single hairline between sidebar and canvas. Spacing runs on 4 / 8 / 16 /
20 / 24px, with 16px as the default gap. Breakpoints at 1100px (reef layout), 860px and 560px (phone: single
column, tiles stack). The game player and Reef World take the whole viewport.

## Elevation & Depth

Flat by default. Depth comes from tone (white cards on Seafoam Mist, Raised panels inside) and hairline borders,
not shadows. Shadows appear only on things that float above the page: menus, dialogs, and the end-of-game card
over a game.

### Shadow Vocabulary

- **Menu float** (`0 8px 24px rgb(6 44 85 / 0.14)`): dropdown menus.
- **Dialog float** (`0 16px 40px rgb(6 44 85 / 0.2)`): dialogs and the shop.
- **Over-game float** (`0 20px 50px rgb(0 0 0 / 0.35)`): cards shown on top of a running game.

### Named Rules

**The Flat Harbour Rule.** Anything that sits in the page is flat. Only what floats above the page casts a
shadow.

## Shapes

Soft and sure: every control is a pill (999px), every card and panel has gently rounded 16px corners, inputs and
inner elements 10px, quiz answer buttons 14px. Borders are 1px hairlines; selection is shown with a 2px stroke or
a tinted border, never a thick side bar. Game covers are full-bleed illustrations clipped to the card's top
corners.

## Components

### Buttons

Pill-shaped and confident, with a small press-down (scale 0.97) on tap.

- **Shape:** fully rounded (999px), 36px tall (32px small), 16px side padding.
- **Primary:** Deep Harbour Navy fill, white 14px semibold label; hover Harbour Navy Light.
- **Secondary:** white fill, Control stroke; hover darkens the stroke to Text.
- **Ghost:** no fill; hover Active background. **Danger:** Negative text, pale negative hover.
- **On navy (game player):** ghost-light, white text with a 45% white stroke; pressed turns solid white.
- **Disabled:** 50% opacity. Motion: 140ms on the shared ease, none under reduced motion.

### Chips (pills)

- **Style:** 12px semibold on a pale tinted pill; neutral by default, positive / negative / warning pairs for
  status ("Was due Nov 3").

### Cards / Containers

- **Corner Style:** 16px.
- **Background:** Surface with a Border hairline (cards), or Raised with no border (tonal panels and stat tiles).
- **Shadow Strategy:** none (see Elevation).
- **Internal Padding:** 16-20px.

### Inputs / Fields

- **Style:** white, 1px Control stroke, 10px corners, 40px tall, 15px text; label above at 14px medium.
- **Focus:** 2px Lagoon Teal outline and border.
- **Error:** negative stroke with the message below.

### Switches

- **Style:** a native checkbox with `role="switch"`: 40 x 24px track (Control off, Harbour Navy on) and an
  18px white thumb. In settings each switch sits in its own card whose border turns Lagoon Teal when on.

### Navigation

- **Teacher:** sidebar list of classes (selected row on Raised), tabs with a 2px Text underline for the selected
  tab and a muted count.
- **Student:** a slim top bar with the wordmark, Home and My progress (selected item on a Raised pill), the
  Reading menu and sign out; class tabs as cards, the selected one filled navy.

### Quiz card (signature)

The white question card on the navy stage: a segmented progress bar (one step per question: positive, negative,
Lagoon Teal for now, Raised for to come), "Question n of N", a 28px prompt with an underlined blank, and 64px
answer buttons with a numbered key badge, turning positive or negative after checking.

## Do's and Don'ts

### Do:

- **Do** keep one Deep Harbour Navy filled button per area (The One Filled Button Rule).
- **Do** use Lagoon Teal for progress, data and focus only.
- **Do** put new colours in `:root` variables so the high-contrast option reaches them.
- **Do** keep page titles between 16px and 32px and student copy to one or two short sentences.
- **Do** keep shadows for floating layers only (menu, dialog, over-game card).

### Don't:

- **Don't** use coral, cyan or yellow in app chrome; they belong to game covers, the reef and the games.
- **Don't** add a coloured bar down one side of a rounded card to mark it; use a full border, a tint or a label.
- **Don't** add emoji, gradients or a violet accent to app screens (removed in the cleanup pass).
- **Don't** bring back the thin serif for headings; headings are bold Instrument Sans.
