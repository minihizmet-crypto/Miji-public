export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { image, confidence = 40 } = req.body || {};
    const apiKey = process.env.ROBOFLOW_API_KEY;
    const model = process.env.ROBOFLOW_MODEL || "coco";
    const version = process.env.ROBOFLOW_VERSION || "3";

    if (!apiKey) {
      return res.status(503).json({ error: "Roboflow is not configured" });
    }

    if (typeof image !== "string" || image.length < 50) {
      return res.status(400).json({ error: "Invalid image" });
    }

    // Keep the serverless function bounded and prevent accidental huge uploads.
    if (image.length > 12 * 1024 * 1024) {
      return res.status(413).json({ error: "Image too large" });
    }

    const endpoint =
      `https://detect.roboflow.com/${encodeURIComponent(model)}/${encodeURIComponent(version)}?api_key=${encodeURIComponent(apiKey)}&confidence=${encodeURIComponent(confidence)}&overlap=30`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: image.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, ""),
    });

    const raw = await response.text();

    if (!response.ok) {
      return res.status(502).json({
        error: "Roboflow request failed",
        status: response.status,
      });
    }

    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return res.status(502).json({ error: "Invalid Roboflow response" });
    }

    return res.status(200).json({
      predictions: Array.isArray(data?.predictions) ? data.predictions : [],
    });
  } catch (error) {
    return res.status(500).json({ error: "Roboflow analysis failed" });
  }
}
