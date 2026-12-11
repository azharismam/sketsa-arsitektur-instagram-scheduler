import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { loadEnvFile } from "./validate.js";

loadEnvFile();
const execFileAsync = promisify(execFile);

const topics = [
  {
    query: "modern house architecture",
    title: "3 prinsip desain rumah modern",
    caption: "Rumah modern bukan sekadar fasad putih. Mulai dari proporsi, pencahayaan alami, dan hubungan antar-ruang agar hunian terasa nyaman dan efisien.",
  },
  {
    query: "minimalist concrete architecture",
    title: "Mengapa beton minimalis terasa kuat",
    caption: "Beton ekspos memberi kesan kokoh, tetapi detail sambungan, kontrol kelembapan, dan ketahanan terpisah menentukan kualitas hasil akhirnya.",
  },
  {
    query: "passive house sunlight",
    title: "Maksimalkan cahaya alami",
    caption: "Jendela besar sebaiknya diseimbangkan dengan orientasi matahari, ventilasi silang, dan naungan agar cahaya masuk tanpa membuat ruangan panas.",
  },
  {
    query: "small house interior",
    title: "Rumah kecil tetap nyaman",
    caption: "Kuncinya adalah sirkulasi, penyimpanan terintegrasi, dan furnitur proporsional. Jangan mengisi setiap sudut dengan fungsi tanpa jeda visual.",
  },
  {
    query: "facade building construction",
    title: "Fasad yang menarik dan fungsional",
    caption: "Fasad perlu melindungi bangunan dari hujan dan panas, bukan hanya tampil menarik. Material, kedap air, dan perawatan adalah bagian utama.",
  },
  {
    query: "architect working drawing",
    title: "Gambar kerja menentukan kualitas bangunan",
    caption: "Gambar kerja yang jelas meminimalkan salah tafsir di lapangan. Detail, notasi, dimensi, dan koordinasi antar-disiplin harus konsisten.",
  },
  {
    query: "sustainable architecture building",
    title: "Desain pasif membantu hemat energi",
    caption: "Orientasi bangunan, pelindung matahari, ventilasi silang, dan pemilihan material dapat mengurangi kebutuhan pendinginan. Hasilnya tetap perlu disesuaikan dengan iklim dan kondisi tapak.",
  },
];

async function fetchCommonsPhotos(query, count = 3) {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrsearch", `${query} filetype:bitmap`);
  url.searchParams.set("gsrlimit", String(count));
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url|extmetadata");
  url.searchParams.set("iiurlwidth", "1080");
  url.searchParams.set("format", "json");
  url.searchParams.set("origin", "*");

  const response = await fetch(url, {
    headers: { "User-Agent": "SketsaArsitekturContentBot/1.0" },
  });
  if (!response.ok) throw new Error(`Wikimedia returned HTTP ${response.status}`);
  const data = await response.json();
  const pages = Object.values(data.query?.pages || {});
  if (!pages.length) throw new Error(`No Wikimedia photos found for: ${query}`);

  return pages
    .filter((page) => page.imageinfo?.[0]?.thumburl)
    .map((page) => {
      const info = page.imageinfo[0];
      const artist = info.extmetadata?.Artist?.value?.replace(/<[^>]+>/g, "") || "Wikimedia contributor";
      const license = info.extmetadata?.LicenseShortName?.value || "Check page";
      return {
        url: info.thumburl,
        pageUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title)}`,
        artist,
        license,
      };
    });
}

async function download(url, destination) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed: ${response.status} ${url}`);
  await writeFile(destination, Buffer.from(await response.arrayBuffer()));
}

function nextScheduledDates(count) {
  const dates = [];
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const current = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const today = new Date(Date.UTC(Number(current.year), Number(current.month) - 1, Number(current.day)));

  for (let offset = 0; dates.length < count; offset++) {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() + offset);
    if (date.getUTCDay() !== 0) {
      dates.push(date.toISOString().slice(0, 10));
    }
  }
  return dates;
}

function getPublicAssetUrl(filename) {
  const repository = process.env.GITHUB_REPOSITORY;
  const branch = process.env.ASSET_BRANCH || process.env.GITHUB_REF_NAME;
  if (!repository || !branch) {
    throw new Error("Asset hosting requires a GitHub repository and branch; run generation in the configured GitHub Actions workflow");
  }
  return `https://raw.githubusercontent.com/${repository}/${encodeURIComponent(branch)}/assets/${encodeURIComponent(filename)}`;
}

function attribution(photos) {
  return photos
    .map((photo) => `${photo.artist} (${photo.license}) ${photo.pageUrl}`)
    .join("\n");
}

async function makeReel(photoPaths, outputPath) {
  const inputs = [];
  photoPaths.forEach((photo) => inputs.push("-loop", "1", "-t", "4", "-i", photo));
  const filter = [
    "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1[v0]",
    "[1:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1[v1]",
    "[2:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1[v2]",
    "[v0][v1][v2]concat=n=3:v=1:a=0,format=yuv420p[v]",
  ].join(";");

  await execFileAsync("ffmpeg", [
    "-y", ...inputs,
    "-filter_complex", filter,
    "-t", "12",
    "-r", "30",
    "-c:v", "libx264",
    "-preset", "fast",
    "-movflags", "+faststart",
    "-pix_fmt", "yuv420p",
    outputPath,
  ]);
}

const queueDir = path.resolve("queue");
const assetsDir = path.resolve("assets");
await mkdir(queueDir, { recursive: true });
await mkdir(assetsDir, { recursive: true });

const existingQueue = await readdir(queueDir).catch(() => []);
const futureQueue = [];
for (const file of existingQueue.filter((name) => name.endsWith(".json"))) {
  try {
    const item = JSON.parse(await readFile(path.join(queueDir, file), "utf8"));
    if (item.scheduledDate >= new Date().toISOString().slice(0, 10)) futureQueue.push(item);
  } catch {
    // Validation in the next step reports malformed manifests.
  }
}
if (futureQueue.length >= 7) {
  console.log("A complete 7-day queue already exists");
  process.exit(0);
}

const dates = nextScheduledDates(topics.length);
for (let index = 0; index < topics.length; index++) {
  const topic = topics[index];
  const photos = await fetchCommonsPhotos(topic.query, 3);
  const stem = dates[index].replaceAll("-", "");
  const photoPaths = [];

  for (let photoIndex = 0; photoIndex < photos.length; photoIndex++) {
    const photoPath = path.join(assetsDir, `${stem}-${photoIndex + 1}.jpg`);
    await download(photos[photoIndex].url, photoPath);
    photoPaths.push(photoPath);
  }

  let item;
  if (index === 1 || index === 5) {
    const mediaUrl = getPublicAssetUrl(`${stem}-1.jpg`);
    item = {
      type: "feed",
      mediaUrl,
      caption: `${topic.title}\n\n${topic.caption}\n\nFoto: ${attribution(photos)}\n\n#arsitektur #desainrumah #pembangunanmodern #arsitekturedukasi`,
      scheduledDate: dates[index],
      source: attribution(photos),
    };
  } else {
    const reelPath = path.join(assetsDir, `${stem}-reel.mp4`);
    await makeReel(photoPaths, reelPath);
    const mediaUrl = getPublicAssetUrl(`${stem}-reel.mp4`);
    item = {
      type: "reels",
      mediaUrl,
      caption: `${topic.title}\n\n${topic.caption}\n\nVisual: ${attribution(photos)}\n\n#reelsarsitektur #desainbangunan #pembangunan #arsitekturedukasi`,
      scheduledDate: dates[index],
      shareToFeed: true,
      source: attribution(photos),
    };
  }

  await writeFile(path.join(queueDir, `${stem}.json`), JSON.stringify(item, null, 2));
}

console.log(`Generated 7-day content plan starting ${dates[0]}`);
