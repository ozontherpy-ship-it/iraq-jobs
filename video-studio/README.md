# video-studio

Text-to-video and image-to-video web app. Node 20+, no npm dependencies, video generation by [fal.ai](https://fal.ai).

## Run

```sh
cd video-studio
npm start          # http://127.0.0.1:3000
npm test           # no network, no paid calls
```

## Demo mode and real mode

| | `FAL_KEY` | `GET /api/config` | `POST /api/generate` |
|---|---|---|---|
| Demo | not set | `{"mode":"demo"}` | 501, nothing is sent anywhere |
| Real | set | `{"mode":"fal"}` | submits a paid job to fal.ai |

Create a key in the fal.ai dashboard, then:

```sh
FAL_KEY="your-key" npm start
```

Do not put the key in `public/` or commit it. The server does not read `.env` files by itself
(on Node 20.6+ you can run `node --env-file=.env server.js`; keep `.env` out of git).

## Settings (environment variables)

| Variable | Default |
|---|---|
| `HOST` / `PORT` | `127.0.0.1` / `3000` |
| `FAL_KEY` | unset (demo mode) |
| `FAL_TEXT_MODEL` | `fal-ai/kling-video/v3/standard/text-to-video` |
| `FAL_IMAGE_MODEL` | `fal-ai/kling-video/v3/standard/image-to-video` |
| `FAL_IMAGE_FIELD` | `start_image_url` (name of the image parameter; some models use `image_url`) |
| `FAL_QUEUE_URL` | `https://queue.fal.run` |
| `MAX_GENERATIONS_PER_MINUTE` | `5` |
| `ALLOWED_HOSTS` | extra accepted `Host` values, comma separated, e.g. `studio.example.com` |

The server sends `prompt` and `duration` (`"5"` or `"10"`), plus `aspect_ratio` for text-to-video.
The Kling image-to-video schema has no `aspect_ratio`, so the chosen ratio is not sent with an image.
If only an image is given, a generic "animate this image" prompt is added.
Before overriding a model, check that it accepts these parameters.

## API

- `GET /api/config` returns `{"mode":"fal"|"demo"}`
- `POST /api/generate` with `Content-Type: application/json`:
  `{"prompt": string, "image": dataURL|null, "aspect_ratio": "16:9"|"9:16"|"1:1", "duration": 5|10}` returns 202 `{"id"}`
- `GET /api/jobs/:id` returns `{"status":"queued"|"running"|"done"|"error", "videoUrl"?, "error"?}`
- Errors are `{"error": string}`. Images: PNG, JPEG or WebP up to 10MB. Prompt: up to 2500 characters.

## Cost

- Every accepted generation in real mode is billed by fal.ai. Pricing is per second of video, so 10s costs
  about twice as much as 5s. Check the current price on the model's fal.ai page before use.
- Kling v3 generates audio by default, which can cost more than silent video. This server does not change that default.
- Submissions are never retried automatically. The rate limit is a safety net, not a budget:
  set spending limits in your fal.ai account.
- Closing the page does not cancel a job that was already submitted.

## Security

- There is **no login**. Keep the default `127.0.0.1`. If you set `HOST` to anything else, anyone who can
  reach the port can spend your credit, so put authentication in front of it.
- The key stays on the server: it is never sent to the browser or logged.
- Requests with a cross-origin `Origin`, or an unexpected `Host` on loopback, are rejected (CSRF and DNS
  rebinding protection). Behind a reverse proxy or port forwarding, set `ALLOWED_HOSTS` and keep the `Host` header.
- Uploaded images and prompts are sent to fal.ai. The returned video URL is hosted by fal.ai and
  anyone who has the link may be able to open it.
- Jobs are kept in memory (last 500). Restarting the server forgets them, although fal.ai may still finish and bill them.
