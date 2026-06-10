const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const root = __dirname;
loadDotEnv(path.join(root, ".env.local"));

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 4174);
const deerApiBaseUrl = process.env.DEERAPI_BASE_URL || "https://api.deerapi.com";
const deerApiTimeoutMs = Number(process.env.DEERAPI_TIMEOUT_MS || 120000);
const lumaApiBaseUrl = process.env.LUMA_API_BASE_URL || "https://api.lumalabs.ai";
const lumaModelsEndpoint = process.env.LUMA_MODELS_ENDPOINT || "";
const lumaChatEndpoint = process.env.LUMA_CHAT_ENDPOINT || "";

listenWithFallback(port);

function listenWithFallback(desiredPort) {
  const server = createServer();
  server.once("error", (error) => {
    if (error.code === "EADDRINUSE") {
      listenWithFallback(desiredPort + 1);
      return;
    }
    console.error(error);
    process.exitCode = 1;
  });
  server.listen(desiredPort, host, () => {
    console.log(`Prompt compiler running at http://${host}:${desiredPort}/`);
  });
}

function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || `${host}:${port}`}`);

      if (req.method === "GET" && url.pathname === "/api/deer/status") {
        return sendJson(res, 200, {
          configured: Boolean(process.env.DEERAPI_API_KEY),
          keyPath: path.join(root, ".env.local"),
        });
      }

      if (req.method === "GET" && url.pathname === "/api/deer/models") {
        return handleDeerModels(res);
      }

      if (req.method === "GET" && url.pathname === "/api/luma/models") {
        return handleLumaModels(res);
      }

      if (req.method === "POST" && url.pathname === "/api/luma/validate") {
        return handleLumaValidation(req, res);
      }

      if (req.method === "POST" && url.pathname === "/api/deer/generate") {
        return handleImageGeneration(req, res);
      }

      if (req.method !== "GET") {
        return sendText(res, 405, "Method not allowed");
      }

      return serveStatic(url.pathname, res);
    } catch (error) {
      return sendJson(res, 500, { error: error.message || "Internal server error" });
    }
  });
}

async function handleImageGeneration(req, res) {
  const apiKey = process.env.DEERAPI_API_KEY;
  if (!apiKey) {
    return sendJson(res, 500, {
      error: `DEERAPI_API_KEY is not configured. Put it in ${path.join(root, ".env.local")}`,
    });
  }

  const body = await readJson(req);
  const prompt = String(body.prompt || "").trim();
  if (!prompt) {
    return sendJson(res, 400, { error: "Missing prompt." });
  }

  const model = body.model || "gemini-3.1-flash-image-preview";
  const aspectRatio = body.aspectRatio || "1:1";
  const imagePrompt = [
    prompt,
    "Generate one clean image for image-to-3D reconstruction.",
    "Keep one centered subject, clear silhouette, no extra scenery, no text, no watermark.",
  ].join("\n");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), deerApiTimeoutMs);

  let upstream;
  try {
    upstream = await fetch(
      `${deerApiBaseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: imagePrompt }] }],
          generationConfig: {
            responseModalities: ["TEXT", "IMAGE"],
            imageConfig: { aspectRatio },
          },
        }),
      },
    );
  } catch (error) {
    const isAbort = error.name === "AbortError";
    return sendJson(res, isAbort ? 504 : 502, {
      error: isAbort
        ? "DeerAPI image generation timed out."
        : `Could not reach DeerAPI: ${formatNetworkError(error)}.`,
    });
  } finally {
    clearTimeout(timeout);
  }

  const raw = await upstream.text();
  const payload = safeJsonParse(raw);

  if (!upstream.ok) {
    return sendJson(res, upstream.status, {
      error: extractErrorMessage(payload) || raw || `DeerAPI request failed with ${upstream.status}.`,
    });
  }

  const image = extractImage(payload);
  if (!image) {
    return sendJson(res, 502, {
      error: "DeerAPI response did not contain an image.",
    });
  }

  return sendJson(res, 200, image);
}

async function handleDeerModels(res) {
  const configuredModels = parseModelList(process.env.DEER_IMAGE_MODELS);
  const fallbackModels = configuredModels.length
    ? configuredModels
    : [
        "gemini-3.1-flash-image-preview",
        "gemini-2.5-flash-image-preview",
        "gemini-2.0-flash-preview-image-generation",
      ];

  const apiKey = process.env.DEERAPI_API_KEY;
  if (!apiKey) {
    return sendJson(res, 200, {
      configured: false,
      models: fallbackModels.map(modelRecord),
      note: "DEERAPI_API_KEY is not configured. Showing fallback image models.",
    });
  }

  try {
    const response = await fetch(`${deerApiBaseUrl}/v1beta/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      return sendJson(res, 200, {
        configured: true,
        models: fallbackModels.map(modelRecord),
        note: extractErrorMessage(payload) || "Could not list DeerAPI models. Showing fallback image models.",
      });
    }

    const models = normalizeModelPayload(payload)
      .filter((model) => isLikelyImageModel(model.id, model.raw))
      .map((model) => ({ id: model.id, name: model.name || model.id }));

    return sendJson(res, 200, {
      configured: true,
      models: models.length ? models : fallbackModels.map(modelRecord),
      note: models.length
        ? "Loaded DeerAPI models from the configured key."
        : "DeerAPI model list returned no obvious image models. Showing fallback image models.",
    });
  } catch (error) {
    return sendJson(res, 200, {
      configured: true,
      models: fallbackModels.map(modelRecord),
      note: `Could not reach DeerAPI model list: ${formatNetworkError(error)}. Showing fallback image models.`,
    });
  }
}

async function handleLumaModels(res) {
  const localModel = {
    id: "local-semantic-compiler",
    name: "Local semantic compiler",
  };
  const configuredPromptModels = parseModelList(process.env.LUMA_PROMPT_MODELS).map((id) => ({
    id,
    name: id,
  }));
  const defaultLumaModels = [
    { id: "luma-photon-flash-1", name: "Luma Photon Flash 1" },
    { id: "luma-photon-1", name: "Luma Photon 1" },
    { id: "luma-ray-2", name: "Luma Ray 2" },
    { id: "luma-ray-flash-2", name: "Luma Ray Flash 2" },
  ];
  const apiKey = process.env.LUMA_API_KEY || process.env.LUMA_API_TOKEN;

  if (!apiKey || !lumaModelsEndpoint) {
    if (!apiKey) {
      return sendJson(res, 200, {
        configured: false,
        models: [localModel, ...configuredPromptModels],
        note: "LUMA_API_KEY is not configured yet. Local compiler is active.",
      });
    }

    const probe = await probeLumaKey(apiKey);
    return sendJson(res, 200, {
      configured: probe.ok,
      models: [localModel, ...(configuredPromptModels.length ? configuredPromptModels : defaultLumaModels)],
      note: probe.ok
        ? configuredPromptModels.length
          ? "LUMA_API_KEY appears valid. Showing configured prompt model whitelist."
          : "LUMA_API_KEY appears valid. Showing current default Luma model set."
        : `LUMA_API_KEY is configured, but live entitlement discovery is unavailable. ${probe.note}`,
    });
  }

  try {
    const endpoint = lumaModelsEndpoint.startsWith("http")
      ? lumaModelsEndpoint
      : `${lumaApiBaseUrl}${lumaModelsEndpoint}`;
    const response = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      return sendJson(res, 200, {
        configured: true,
        models: [localModel],
        note: extractErrorMessage(payload) || "Could not list Luma models. Local compiler is active.",
      });
    }

    const models = normalizeModelPayload(payload).map((model) => ({
      id: model.id,
      name: model.name || model.id,
    }));

    return sendJson(res, 200, {
      configured: true,
      models: models.length ? models : [localModel],
      note: models.length ? "Loaded Luma models from the configured key." : "No Luma models returned. Local compiler is active.",
    });
  } catch (error) {
    return sendJson(res, 200, {
      configured: true,
      models: [localModel],
      note: `Could not reach Luma model list: ${formatNetworkError(error)}. Local compiler is active.`,
    });
  }
}

async function handleLumaValidation(req, res) {
  const apiKey = process.env.LUMA_API_KEY || process.env.LUMA_API_TOKEN;
  const body = await readJson(req);
  const model = String(body.model || "").trim();
  if (!model) {
    return sendJson(res, 400, { ok: false, error: "Missing prompt model." });
  }

  if (model === "local-semantic-compiler") {
    return sendJson(res, 200, {
      ok: true,
      model,
      note: "Local compiler is always available.",
    });
  }

  if (!apiKey) {
    return sendJson(res, 200, {
      ok: false,
      model,
      note: "LUMA_API_KEY is not configured.",
    });
  }

  const endpoint = lumaChatEndpoint || `${lumaApiBaseUrl.replace(/\/$/, "")}/v1/chat/completions`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: "Reply with OK only." }],
        max_tokens: 8,
      }),
    });

    const raw = await response.text();
    const payload = safeJsonParse(raw);
    if (!response.ok) {
      return sendJson(res, 200, {
        ok: false,
        model,
        status: response.status,
        note: extractErrorMessage(payload) || raw || `Validation request failed with ${response.status}.`,
      });
    }

    return sendJson(res, 200, {
      ok: true,
      model,
      endpoint,
      note: extractTextResponse(payload) || "Model accepted the validation request.",
    });
  } catch (error) {
    return sendJson(res, 200, {
      ok: false,
      model,
      note:
        error.name === "AbortError"
          ? "Validation request timed out."
          : `Could not reach prompt model endpoint: ${formatNetworkError(error)}.`,
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function probeLumaKey(apiKey) {
  const candidates = [
    `${lumaApiBaseUrl}/dream-machine/v1/generations`,
    `${lumaApiBaseUrl}/v1/generations`,
    `${lumaApiBaseUrl}/generations`,
  ];

  for (const endpoint of candidates) {
    try {
      const response = await fetch(endpoint, {
        method: "GET",
        headers: { Authorization: `Bearer ${apiKey}` },
      });

      if (response.ok || response.status === 400 || response.status === 405) {
        return {
          ok: true,
          note: `Luma key probe succeeded via ${endpoint}.`,
        };
      }

      if (response.status === 401 || response.status === 403) {
        return {
          ok: false,
          note: `Luma rejected the key at ${endpoint} with ${response.status}.`,
        };
      }
    } catch (error) {
      continue;
    }
  }

  return {
    ok: false,
    note: "Could not verify the Luma key against public base endpoints.",
  };
}

function serveStatic(pathname, res) {
  const requested = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.resolve(root, `.${decodeURIComponent(requested)}`);

  if (!filePath.startsWith(root)) {
    return sendText(res, 403, "Forbidden");
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      return sendText(res, 404, "Not found");
    }

    const ext = path.extname(filePath).toLowerCase();
    const type =
      ext === ".css"
        ? "text/css"
        : ext === ".js"
          ? "text/javascript"
          : ext === ".html"
            ? "text/html"
            : "application/octet-stream";

    res.writeHead(200, {
      "Content-Type": `${type}; charset=utf-8`,
      "Cache-Control": "no-store",
    });
    res.end(data);
  });
}

function extractImage(payload) {
  const openAiImage = payload?.data?.[0];
  if (openAiImage?.b64_json) {
    return { imageUrl: `data:image/png;base64,${openAiImage.b64_json}`, source: "gpt-image" };
  }
  if (openAiImage?.url) {
    return { imageUrl: openAiImage.url, source: "gpt-image" };
  }

  const parts = payload?.candidates?.[0]?.content?.parts || [];
  for (const part of parts) {
    const inline = part.inlineData || part.inline_data;
    if (inline?.data) {
      return {
        imageUrl: `data:${inline.mimeType || inline.mime_type || "image/png"};base64,${inline.data}`,
        source: "gemini",
      };
    }
  }

  return null;
}

function extractTextResponse(payload) {
  const choice = payload?.choices?.[0];
  const content = choice?.message?.content || choice?.text;
  if (typeof content === "string" && content.trim()) return content.trim();

  const parts = payload?.candidates?.[0]?.content?.parts || [];
  return parts.map((part) => part.text).filter(Boolean).join(" ").trim();
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) {
        req.destroy();
        reject(new Error("Request body too large."));
      }
    });
    req.on("end", () => resolve(safeJsonParse(body || "{}")));
    req.on("error", reject);
  });
}

function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

function extractErrorMessage(payload) {
  return payload?.error?.message || payload?.message || payload?.error;
}

function formatNetworkError(error) {
  const parts = [error.message || "network request failed"];
  if (error.cause?.code) parts.push(error.cause.code);
  if (error.cause?.hostname) parts.push(error.cause.hostname);
  if (error.cause?.address) parts.push(error.cause.address);
  if (error.cause?.port) parts.push(`port ${error.cause.port}`);
  return parts.join(" | ");
}

function parseModelList(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function modelRecord(id) {
  return { id, name: id };
}

function normalizeModelPayload(payload) {
  const source =
    payload?.models ||
    payload?.data ||
    payload?.items ||
    payload?.available_models ||
    (Array.isArray(payload) ? payload : []);

  if (!Array.isArray(source)) return [];

  return source
    .map((item) => {
      if (typeof item === "string") return { id: cleanModelId(item), name: cleanModelId(item), raw: item };
      const rawId = item.id || item.name || item.model || item.model_id || item.displayName || item.display_name;
      const id = cleanModelId(rawId);
      if (!id) return null;
      return {
        id,
        name: item.displayName || item.display_name || item.name || id,
        raw: item,
      };
    })
    .filter(Boolean);
}

function cleanModelId(value) {
  return String(value || "")
    .replace(/^models\//, "")
    .trim();
}

function isLikelyImageModel(id, raw) {
  const text = `${id} ${JSON.stringify(raw || {})}`.toLowerCase();
  if (text.includes("embedding")) return false;
  if (text.includes("audio")) return false;
  return text.includes("image");
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function sendText(res, status, text) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim().replace(/^['"]|['"]$/g, "");
    if (key && !process.env[key]) process.env[key] = value;
  }
}
