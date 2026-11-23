# Mission pages: how ours compare to what ranks

Measured 23 November 2026 against the live Google results for "GTA 6 Prologue
walkthrough". Numbers are counted from the served HTML, not estimated.

**Short answer: no. Our mission pages are not better than the pages that
rank, they do not guide a player as well, and as they stand they would not
outrank them.** The detail below is what to do about it.

## The measurements

| | Completion Atlas | beebom | bloxodes |
| --- | --- | --- | --- |
| Words in the article | **710** | 1,098 | **1,366** |
| Images | **1** | 34 | 32 |
| Content `h2` headings | **3** | 6 | **12** |
| `FAQPage` markup | **no** | no | **yes** |
| Video | 1, click-to-load | 6 references | — |

VGC, the number one result, returns 403 to automated requests, so it is not
in the table. Both sites that could be read beat us on every measure that
matters for this query.

## The three real gaps

### 1. Our walkthrough has no headings at all

This is the one I did not expect and it is probably the most damaging.

Our heading outline on the Prologue page is:

```
h1  GTA 6 Prologue walkthrough
h2  Watch it played
h2  Where guides disagree
h2  What you get
```

Three content headings — and **none of them is the walkthrough**. The nine
steps render as an ordered list with no heading above them. The actual
guidance, the reason the page exists, is structurally invisible: a crawler
building a topic outline from headings sees a video, a disagreement and a
reward list, and no walkthrough.

bloxodes, by contrast, makes every step a heading, and writes them as actions:

- "Start the GTA 6 Prologue by Talking to Your Cellmate"
- "Follow CO Wilson to the Counselor's Office and the Flashback"
- "Rob the Payday Loan Store in the Flashback"
- "Keep Moving Through the Police Chase"
- "Return to the Coffee Shop and Get Arrested"

Each one is scannable, each repeats the mission name or a concrete noun, and
each matches how somebody stuck at that exact moment would phrase a search.
Ours says "step 4".

**Also worth fixing:** four of our seven `h2` elements are the footer's
navigation columns — "100% Tracker", "Database", "Guides", "Explore". Those
sit in the heading outline of every page on the site and dilute it. They
should not be `h2`.

### 2. One image against thirty-odd

We have one in-game photograph per mission page, showing the region or the
building. They have roughly one screenshot per step, showing the actual
moment: the prompt on screen, the objective marker, the thing you are
looking at.

Ours answers "where is this". Theirs answers "what am I looking at right
now", which is the question somebody with a controller in their hands is
asking. That gap is not closed by better captions.

### 3. We are the shortest page on the result

710 words against 1,098 and 1,366. We are not thin because we padded less —
we are thin because several steps are one sentence where theirs are a short
paragraph that says what you see, what to press and how you know it worked.

## What we are better at, honestly

These are real and none of them is currently a ranking factor on its own:

- **Sourcing.** Every claim traces to named guides, disagreements are
  published rather than resolved silently, and the page states plainly that
  nothing was tested in game. No competitor does any of this.
- **Spoiler control per step**, so the first three steps are readable before
  you have played and the rest stay covered.
- **Progress tracking** tied to the rest of the site.
- **Click-to-load video**, which loads nothing from Google until asked.
  Better for privacy and speed than their six YouTube references.
- **No ads, and a fast page.**

A reader who cares where information came from is better served here. A
reader stuck in a mission is not.

## Would Google rank us higher?

No, and it is worth being precise about why rather than blaming the index.

- **Coverage:** we are the shortest result for the query and our headings do
  not describe the topic. Both are things ranking systems read directly.
- **Demonstrated first-hand experience:** their screenshots are evidence
  somebody played it. We say in writing that we did not. That is the honest
  thing to say and it is also a weakness on exactly the signal Google's
  guidance emphasises for this kind of content.
- **The site is `noindex`.** `SITE_INDEXING` is not set in Vercel, so the
  question is academic until that changes. Nothing here is competing for
  anything yet.

## What would actually change the answer

In order of effect per unit of work:

1. **Turn every walkthrough step into a heading**, written as an action with
   the concrete noun in it. Costs nothing, needs no new data, fixes the worst
   structural problem on the page, and makes the page scannable.
2. **Demote the footer navigation headings** out of the heading outline.
3. **Write the steps longer** — what you see, what to press, how you know it
   worked. The research for most of this is already in our sources; the steps
   were written tight rather than complete.
4. **Add `FAQPage` to mission pages.** It is on the requirement, catalogue,
   100%, missables and stuck-at-99 pages already, and bloxodes has it here.
5. **Screenshots per step.** The biggest gap and the only one we cannot close
   from research. It needs somebody to play and capture, or a licence.

Items 1 to 4 are a day's work and would close most of the measurable gap.
Item 5 is the one that needs a decision rather than effort.
