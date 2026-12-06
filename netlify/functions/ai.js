
exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  const send = (statusCode, data) => ({
    statusCode,
    headers,
    body: JSON.stringify(data)
  });

  try {
    if (event.httpMethod === "OPTIONS") {
      return send(200, { success: true });
    }

    const accessCode = process.env.ROYAL_AI_ACCESS_CODE;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!accessCode || !apiKey) {
      return send(500, {
        success: false,
        error: "Backend environment variables are missing."
      });
    }

    const auth = event.headers.authorization ||
      event.headers.Authorization || "";

    if (auth !== "Bearer " + accessCode) {
      return send(401, {
        success: false,
        error: "Invalid access code."
      });
    }

    if (event.httpMethod === "GET") {
      return send(200, {
        success: true,
        message: "ROYAL AI Gemini backend is online."
      });
    }

    if (event.httpMethod !== "POST") {
      return send(405, {
        success: false,
        error: "Method not allowed."
      });
    }

    const body = JSON.parse(event.body || "{}");
    const task = String(body.task || "").trim();
    const category = String(body.category || "General").trim();

    if (!task) {
      return send(400, {
        success: false,
        error: "Please provide a task."
      });
    }

    if (task.length > 12000) {
      return send(413, {
        success: false,
        error: "Task is too long."
      });
    }

    const model =
      process.env.GEMINI_MODEL || "gemini-2.5-flash";

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
      model + ":generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [{
              text:
                "You are ROYAL AI V4, a helpful work assistant. " +
                "Task category: " + category +
                "\nUser request:\n" + task
            }]
          }]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return send(response.status, {
        success: false,
        error: data.error?.message ||
          "Gemini API request failed."
      });
    }

    const output = (data.candidates?.[0]?.content?.parts || [])
      .map(part => part.text || "")
      .join("\n")
      .trim();

    if (!output) {
      return send(502, {
        success: false,
        error: "Gemini returned no text."
      });
    }

    return send(200, {
      success: true,
      output: output
    });

  } catch (error) {
    return send(500, {
      success: false,
      error: error.message || "Backend error."
    });
  }
};
  
