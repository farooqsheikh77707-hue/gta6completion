# Claude Code prompt: vehicle frames from YouTube

Paste the prompt below into Claude Code from the repo root. Put these files in `data/vehicles/` first: `gta6_vehicles_base.csv` and `video_segments.csv`.

---

Build a one-off pipeline in `scripts/vehicle-frames/` that pulls vehicle images from YouTube video dYX9L-iYJ8g ("All GTA 6 Vehicles (Full List)" by Atlas Baudelaire). This machine runs Windows with no Python, so use Node plus the standalone binaries.

1. **Tools.** Install `yt-dlp` and `ffmpeg` with winget (`winget install yt-dlp.yt-dlp Gyan.FFmpeg`) if they are missing.

2. **Download.** Run `yt-dlp -f "bv*[height<=1080][ext=mp4]" -o tmp/video.mp4 https://www.youtube.com/watch?v=dYX9L-iYJ8g`. Download the video only, with no audio.

3. **Split by chapter.** Read `data/vehicles/video_segments.csv`. Each row has a chapter with `start_s`, `end_s` and `expected_vehicles`. Every chapter runs about 2.3 s per vehicle, so the video almost certainly shows one clip per vehicle.

4. **Detect cuts in each chapter.** Run ffmpeg scene detection on the chapter's time range:
   `ffmpeg -ss START -to END -i tmp/video.mp4 -vf "select='gt(scene,0.3)',showinfo" -vsync vfr -f null -`
   - Collect the cut timestamps. Lower or raise the 0.3 threshold until the number of clips equals `expected_vehicles`.
   - If the count still doesn't match, record that chapter as "needs review". Don't force the count.

5. **Grab frames.** For each clip, take 3 candidate frames at 35%, 55% and 75% of the clip length. Save them as `tmp/frames/<chapter>/<clipNo>_<a|b|c>.jpg`.

6. **Build a review page.** Generate `tmp/review.html`, a static page with one section per chapter.
   - Each clip appears as a card with its 3 frames side by side.
   - Each card has a dropdown listing only that class's vehicles from `gta6_vehicles_base.csv`. The dropdown is pre-filled in CSV order, but that order is only a guess: the video's order is unknown.
   - The user picks the best frame and confirms the name. Read the name from the on-screen text if the video shows it.
   - A "Download mapping" button exports `vehicle_frames.json` as `[{vehicle_name, chapter, clip, chosen_frame, timestamp_s}]`.

7. **Publish.** After the user saves the mapping, write `scripts/vehicle-frames/publish.mjs`. It should:
   - crop each chosen frame to 16:9, remove letterboxing, resize to 1280 wide plus a 480-wide thumbnail, and convert to WebP with `sharp`;
   - upload to R2 at `vehicles/<slug>/a.webp`;
   - insert `vehicle_images` rows (`vehicle_id`, `shot_type='A'`, `r2_key`, `source='youtube:dYX9L-iYJ8g@<t>s'`, `credit='Atlas Baudelaire (YouTube)'`, `status='approved'`).
   - Pages show the credit line "Image: gameplay capture via Atlas Baudelaire" under the image.

8. **Leave these alone.** The "Everything else" chapter (11:43–12:00) has no matching class. Extract its frames to the review page under "unassigned" and don't map them automatically. Delete `tmp/` after publishing.

Rules: never assign a name without the user confirming it on the review page. Log any chapter where the clip count didn't match.
