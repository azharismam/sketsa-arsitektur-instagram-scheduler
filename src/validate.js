import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { readFileSync, existsSync } from "node:fs";

export function validateItem(item) {
  const errors = [];
  if (!item || typeof item !== "object") return ["Manifest must be an object"];
  if (!["feed", "reels"].includes(item.type)) errors.push("type must be feed or reels");
  if (!/^https?:\/\/\S+/.test(item.mediaUrl || "")) errors.push("mediaUrl must be a public HTTP(S) URL");
  if (typeof item.caption !== "string" || item.caption.trim().length === 0) errors.push("caption is required");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.scheduledDate || "")) errors.push("scheduledDate must use YYYY-MM-DD");
  if (item.coverUrl && !/^https?:\/\/\S+/.test(item.coverUrl)) errors.push("coverUrl must be a public HTTP(S) URL");
  if (item.type === "reels" && item.coverUrl === undefined) {
    // Instagram can generate a cover automatically; no cover URL is required.
  }
  return errors;
}

export function loadEnvFile() {
  if (process.env.IG_USER_ID) return;
  try {
    if (!existsSync(".env")) return;
    const dotenv = readFileSync(".env", "utf8");
    for (const line of dotenv.split(/\r?\n/)) {
      const match = line.match(/^([^#=]+)=(.*)$/);
      if (match) process.env[match[1].trim()] ||= match[2].trim();
    }
  } catch (error) {
    throw new Error(`Failed to load .env: ${error.message}`);
  }
}

const isDirectRun = process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve("src/validate.js");

if (isDirectRun) {
  const queueDir = path.resolve("queue");
  const files = (await readdir(queueDir).catch(() => [])).filter((name) => name.endsWith(".json"));
  const failures = [];

  for (const file of files.sort()) {
    const item = JSON.parse(await readFile(path.join(queueDir, file), "utf8"));
    const errors = validateItem(item);
    if (errors.length) failures.push(`${file}: ${errors.join("; ")}`);
  }

  if (failures.length) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
  console.log(`Validated ${files.length} queue manifest(s)`);
}
