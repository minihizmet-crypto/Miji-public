import fs from "fs";
import path from "path";
import crypto from "crypto";

const VERCEL_TOKEN = process.env.VERCEL_TOKEN;
if (!VERCEL_TOKEN) {
  console.error("VERCEL_TOKEN ortam değişkeni gerekli.");
  process.exit(1);
}
const TEAM_ID = "team_0b30Bs1z7AWleAIbwhmkiDrN";
const PROJECT_NAME = "miniai";
const PROJECT_ID = "prj_Do4QtKiDoTFHCj92GDyrWAjFRfIj";
const DIST_DIR = path.resolve("./dist");

function sha1(buffer) {
  return crypto.createHash("sha1").update(buffer).digest("hex");
}

function getAllFiles(dir, baseDir = dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    // Large native binaries and source-archives belong in release storage, NOT the web deployment.
    // mini-*.zip contain full source + .env => must never reach Vercel.
    if (file === "miniai-linux-x64" || file === "miniai-tui-linux-x64" || file === "miniai-real-tui-linux-arm64") continue;
    if (/^.*\.zip$/i.test(file)) continue;
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      results = results.concat(getAllFiles(filePath, baseDir));
    } else {
      const relPath = path.relative(baseDir, filePath).replace(/\\/g, "/");
      const content = fs.readFileSync(filePath);
      const hash = sha1(content);
      results.push({
        file: relPath,
        path: filePath,
        size: stat.size,
        sha: hash,
        buffer: content,
      });
    }
  }
  return results;
}

function getApiFiles() {
  const apiDir = path.resolve("./api");
  if (!fs.existsSync(apiDir)) return [];
  return getAllFiles(apiDir, apiDir)
    // contact.js yeni bir serverless fonksiyon ekler; Hobby plan 12 fonksiyon limiti var.
    // E-posta talebi (contact) ileride security.js iinde bir endpoint olarak geri eklenir.
    .filter((f) => !["agent-source.js", "cli-chat.js", "nvidia-chat.js", "contact.js"].includes(f.file))
    .map((f) => ({ ...f, file: `api/${f.file}` }));
}

async function uploadFile(fileObj) {
  const res = await fetch(`https://api.vercel.com/v2/files?teamId=${TEAM_ID}`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${VERCEL_TOKEN}`,
      "Content-Length": String(fileObj.size),
      "x-vercel-digest": fileObj.sha,
    },
    body: fileObj.buffer,
  });

  if (res.status === 200 || res.status === 201 || res.status === 409) {
    return true;
  } else {
    const text = await res.text();
    console.error(`Error uploading ${fileObj.file} (${res.status}): ${text}`);
    return false;
  }
}

async function deploy() {
  console.log(`Scanning dist folder: ${DIST_DIR}...`);
  const files = [...getAllFiles(DIST_DIR), ...getApiFiles()];

  // Add vercel.json for clean SPA routing
  const vercelJsonContent = Buffer.from(JSON.stringify({
    version: 2,
    routes: [
      { src: "/chatrequest", dest: "/api/chatrequest" },
      { src: "/.*\\.(?:zip|env|env\\.local)$|\\.git", status: 404 },
      { src: "/(.*)", continue: true, headers: {
        "X-Frame-Options": "DENY",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Permissions-Policy": "geolocation=(), microphone=(self), camera=()",
        "Content-Security-Policy-Report-Only": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https:; frame-ancestors 'none'"
      } },
      { handle: "filesystem" },
      { src: "/(.*)", dest: "/index.html" }
    ],
    headers: [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "geolocation=(), microphone=(self), camera=()" },
          { key: "Content-Security-Policy-Report-Only", value: "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https:; frame-ancestors 'none'" }
        ]
      }
    ]
  }, null, 2));

  files.push({
    file: "vercel.json",
    size: vercelJsonContent.length,
    sha: sha1(vercelJsonContent),
    buffer: vercelJsonContent
  });
  console.log(`Found ${files.length} files to deploy.`);

  // Upload all files
  for (const f of files) {
    await uploadFile(f);
  }

  // Create deployment with null framework to bypass server build
  console.log("Creating production deployment on Vercel...");
  const deploymentFiles = files.map((f) => ({
    file: f.file,
    sha: f.sha,
    size: f.size,
  }));

  const deployRes = await fetch(`https://api.vercel.com/v13/deployments?teamId=${TEAM_ID}&forceNew=1`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${VERCEL_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: PROJECT_NAME,
      project: PROJECT_ID,
      target: "production",
      files: deploymentFiles,
      projectSettings: {
        framework: null,
        buildCommand: null,
        outputDirectory: null,
        installCommand: null,
        devCommand: null,
      },
    }),
  });

  const deployData = await deployRes.json();
  if (!deployRes.ok) {
    console.error("❌ Deployment creation failed:", JSON.stringify(deployData, null, 2));
    process.exit(1);
  }

  const deployId = deployData.id;
  console.log(`Deployment created: ${deployId}`);
  console.log("Waiting for deployment to be READY...");

  // Poll for ready state
  let isReady = false;
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const checkRes = await fetch(`https://api.vercel.com/v13/deployments/${deployId}?teamId=${TEAM_ID}`, {
      headers: { "Authorization": `Bearer ${VERCEL_TOKEN}` },
    });
    const checkData = await checkRes.json();
    console.log(`Deployment status: ${checkData.readyState}`);
    if (checkData.readyState === "READY") {
      isReady = true;
      break;
    }
    if (checkData.readyState === "ERROR" || checkData.readyState === "CANCELED") {
      console.error("Deployment failed:", checkData.error || checkData.errorMessage);
      break;
    }
  }

  if (isReady) {
    // Assign production alias miniai-eta.vercel.app
    console.log("Assigning domain alias miniai-eta.vercel.app...");
    const aliasRes = await fetch(`https://api.vercel.com/v2/deployments/${deployId}/aliases?teamId=${TEAM_ID}`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${VERCEL_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ alias: "miniai-eta.vercel.app" }),
    });
    const aliasData = await aliasRes.json();

    console.log("\n========================================");
    console.log("🚀 PRODUCTION DEPLOYMENT ACTIVE!");
    console.log(`🌐 Live URL: https://miniai-eta.vercel.app`);
    console.log(`🌐 Primary URL: https://${deployData.url}`);
    console.log("========================================\n");
  } else {
    console.error("Deployment did not reach READY state.");
    process.exit(1);
  }
}

deploy().catch((err) => {
  console.error("Deploy script error:", err);
  process.exit(1);
});
