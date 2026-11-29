# Saved permissions

One file per grant, named `<site>-<yyyy-mm-dd>.eml` or `.md`, holding the
reply itself — headers included where possible, so the sender and date are
visible rather than retyped.

`lib/mission-images.json` points at a file in here from each entry in its
`grants` object, and the test suite checks the file is present. An image whose
grant names an evidence file that is not here will fail the build rather than
reach the site.

Nothing is in here yet. That is the correct state until a reply arrives.
