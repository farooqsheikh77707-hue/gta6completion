# Asking for image permission

Credit only counts as payment when the licence says so. For anything without a
licence, the way to get "use it and credit it" is to ask for it — which nobody
has done yet, and which costs an afternoon.

Below is a template and a target list. Send from a real name and a real address
on the domain, not a no-reply.

## Who to ask, and in what order

Ordered by how likely a yes is and how much it buys.

| Site | Images per mission | Why they might say yes |
|---|---|---|
| GTABase | 5–7 | Multilingual, structured, already links out to sources. Most likely to treat this as a normal licensing question. |
| Beebom | ~13 | Credits its images to Rockstar Games, so it may not be theirs to license — ask who holds them. |
| GamingProMax | unknown | Smaller operation; a credited link may be worth more to them than to us. |
| TheClick | unknown | Blocks automated requests, which suggests they care about their assets. Ask properly. |
| KeenGamer | ~8 on hub pages | Captions its images, so it thinks about them. |
| PowerPyx | ~18 | Most images of anyone. Long-established and may simply decline. |
| VGC | unknown | A commercial publisher; expect a licensing desk and a fee, not a favour. |

Beebom is the informative one regardless of the answer: if their images really
are Rockstar's, then every site carrying similar shots has the same problem,
and the only clean routes are the CC BY set, commissioned captures, or player
submissions.

## The email

Keep it short. A long email asking for a favour reads as a negotiation.

> Subject: Permission to use two or three of your GTA 6 screenshots, with credit
>
> Hello,
>
> I run Completion Atlas (gta6completion.app), a GTA 6 completion tracker and
> walkthrough site. We publish 101 mission walkthroughs with our sources cited
> on every page — yours among them, where we have used your guide as a source.
>
> I would like to ask permission to use a small number of your mission
> screenshots — two or three per mission at most — on our walkthrough pages.
>
> What we would do in return:
>
> - Credit you visibly under every image, naming your site.
> - Link that credit to the specific page the image came from, not just your
>   homepage.
> - Keep the images at the size we display and not offer them for download.
> - Remove any image immediately if you ask, no questions.
>
> What we would not do: claim them as our own, strip your branding, or use them
> anywhere other than the mission page they illustrate.
>
> If a paid licence is how you prefer to handle this, I am happy to discuss
> terms. If the answer is no, that is completely fine and I will not ask again.
>
> If it helps, here is one of our pages so you can see the context and the way
> we credit sources: gta6completion.app/missions/tourist-trap
>
> Thank you for your time,
> [name]
> [email on the gta6completion.app domain]

## If someone says yes

Record it, do not remember it — and the build now enforces that rather than
trusting anyone to. An image in `lib/mission-images.json` must carry either a
commercial-use licence or a `grantId` resolving to an entry in `grants`, and
that entry must point at an evidence file that is actually in the repository.
An image with a verbal yes and nothing saved fails the test suite, which is the
right outcome: a push to `main` deploys, so "do not publish it yet" cannot be
something a person remembers.

What a usable grant has to contain:

| Field | Why |
|---|---|
| `holder` | Who owns the thing being granted. |
| `grantedBy` | The person and the address it came from. |
| `grantedAt` | The date. |
| `scope` | What was actually permitted, in their words. "A few images" is not a scope; "up to three per mission page, displayed at page size, credited with a link" is. |
| `revocable` | Almost always yes. Worth knowing before you build on it. |
| `evidence` | Repo path to the saved email. Checked for real. |
| `coversUnderlyingArtwork` | See below. This is the one that catches people. |

Save the email itself into `docs/permissions/` as a file. A permission nobody
can produce is a permission you do not have.

## The layer a yes from these sites may not cover

A guide site can licence you its own photography. It cannot licence you the
game inside the photograph unless it holds that right itself.

Beebom credits every image on its mission pages to Rockstar Games — we measured
43 of 43 across six pages. So a yes from Beebom settles Beebom's interest and
leaves Rockstar's untouched. The same is true of the others; they simply do not
print a credit line, which makes the position harder to check rather than
different.

So when a reply arrives, the question to put back is plain:

> Does your permission cover the game footage in the screenshots, or only your
> own capture of it? If only the capture, do you know whether Rockstar's media
> policy allows a commercial site to republish it?

`coversUnderlyingArtwork: false` records a grant honestly and still refuses to
publish on it, because that is what a half-cleared image is. Nobody has to
remember the distinction at the point of committing.

## If someone says no, or does not reply

No means no, and silence means no. Neither is an opening to take the images
anyway, and asking first then taking them is worse than never asking, because
it shows the copying was deliberate.

## What to do first anyway

Asking is option two. Option one is finishing the licensed set we are already
on: gtadb.org publishes its in-game photographs under CC BY 4.0, which permits
commercial use with credit, and we currently use 80 of them.

The blocker that used to sit here is gone. This document previously said the
landmark index refused automated clients and had to be saved by hand from a
browser. That was the wrong door. The project's source repository is
`github.com/rolux/gtadb.org`, its `LICENSE-DATA` puts `map/data/*/landmarks.json`
and `map/photos/**.jpg` under CC BY 4.0 explicitly, and the data file fetches
fine from `raw.githubusercontent.com`. It is now in the repository at
`lib/gtadb/landmarks-raw.json` and `scripts/build-landmarks.ts` builds the map's
dataset from it.

`map/photos/**.jpg` in that same repository is the route to the 17 mission pages
still carrying no visual. Same licence, same credit line, nobody's permission
needed. Their readme asks that people use git rather than scraping the live
site, which is worth honouring.

That is a bigger win than any single permission grant, and it needs no one's
agreement.
