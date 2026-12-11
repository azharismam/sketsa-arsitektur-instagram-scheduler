import { readFile, readdir, rename, mkdir } from "node:fs/promises";
import path from "node:path";

import {
  createMediaContainer,
  publishMediaContainer,
  waitForContainer,
} from "./instagram.js";
import { loadEnvFile, validateItem } from "./validate.js";

loadEnvFile();

const queueDir = path.resolve("queue");
const publishedDir = path.resolve("published");
const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: process.env.TIME_ZONE || "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

await mkdir(publishedDir, { recursive: true });
const files = (await readdir(queueDir).catch(() => [])).filter((name) => name.endsWith(".json"));

for (const file of files.sort()) {
  const queuePath = path.join(queueDir, file);
  const item = JSON.parse(await readFile(queuePath, "utf8"));
  if (item.scheduledDate !== today) continue;

  const errors = validateItem(item);
  if (errors.length) throw new Error(`Invalid queue item ${file}: ${errors.join("; ")}`);

  const userId = process.env.IG_USER_ID;
  const accessToken = process.env.IG_ACCESS_TOKEN;
  if (!userId || !accessToken) {
    throw new Error("Missing IG_USER_ID or IG_ACCESS_TOKEN");
  }

  const created = await createMediaContainer({ userId, accessToken, item });
  if (item.type === "reels") {
    await waitForContainer({ creationId: created.id, accessToken });
  }

  const published = await publishMediaContainer({
    userId,
    accessToken,
    creationId: created.id,
  });

  const destination = path.join(publishedDir, `${today}-${file}`);
  await rename(queuePath, destination);
  console.log(`Published ${file}: ${published.id}`);
  process.exit(0);
}

console.log(`No queued post found for ${today} (${process.env.TIME_ZONE || "Asia/Jakarta"})`);
