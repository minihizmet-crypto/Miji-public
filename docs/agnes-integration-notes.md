# Agnes integration notes

Official sources consulted:

- https://wiki.agnes-ai.com/en/docs/agnes-video-v20
- https://agnes-ai.com/doc

Verified API details: base gateway is `https://apihub.agnes-ai.com`; create video task with `POST /v1/videos`; retrieve the recommended result with `GET /agnesapi?video_id=<VIDEO_ID>`; authenticate with `Authorization: Bearer <API_KEY>`. The model is `agnes-video-v2.0`. Create payload supports `prompt`, `width`, `height`, `num_frames`, `frame_rate`, `negative_prompt`, and image/keyframe fields. The response is asynchronous and returns `video_id`, `task_id`, `status`, `progress`, `seconds`, and `size`. Current documentation lists the current price as $0/second, with standard price $0.005/second.

Implementation decision: keep the Agnes key server-only in Vercel `AGNES_API_KEY`; never bundle it in the browser. The project endpoints are `api/generate-video.js` and `api/video-status.js`, while the browser uses the existing `src/services/aiProviderService.ts` polling helper.
