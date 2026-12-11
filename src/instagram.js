export class InstagramApiError extends Error {
  constructor(message, status, responseBody) {
    super(message);
    this.name = "InstagramApiError";
    this.status = status;
    this.responseBody = responseBody;
  }
}

export async function graphRequest(url, options = {}) {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.error) {
    throw new InstagramApiError(
      body.error?.message || `Instagram API returned HTTP ${response.status}`,
      response.status,
      body
    );
  }
  return body;
}

export function createMediaContainer({ userId, accessToken, item }) {
  const url = new URL(`https://graph.facebook.com/v21.0/${userId}/media`);
  url.searchParams.set("access_token", accessToken);

  if (item.type === "reels") {
    url.searchParams.set("media_type", "REELS");
    url.searchParams.set("video_url", item.mediaUrl);
    if (item.coverUrl) url.searchParams.set("cover_url", item.coverUrl);
    url.searchParams.set("share_to_feed", String(item.shareToFeed !== false));
  } else {
    url.searchParams.set("image_url", item.mediaUrl);
  }

  url.searchParams.set("caption", item.caption);

  return graphRequest(url, { method: "POST" });
}

export function publishMediaContainer({ userId, accessToken, creationId }) {
  const url = new URL(`https://graph.facebook.com/v21.0/${userId}/media_publish`);
  url.searchParams.set("creation_id", creationId);
  url.searchParams.set("access_token", accessToken);
  return graphRequest(url, { method: "POST" });
}

export async function waitForContainer({ creationId, accessToken, timeoutMs = 300000 }) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const url = new URL(`https://graph.facebook.com/v21.0/${creationId}`);
    url.searchParams.set("fields", "status_code,status");
    url.searchParams.set("access_token", accessToken);
    const status = await graphRequest(url);

    if (status.status_code === "FINISHED") return status;
    if (status.status_code === "ERROR") {
      throw new Error(`Instagram failed to process the Reels media: ${JSON.stringify(status)}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  throw new Error("Timed out while waiting for Instagram to process Reels media");
}
