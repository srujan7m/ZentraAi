// Removed node-fetch import as Node 22 has global fetch
require("dotenv").config({ path: "../.env" }); // Load .env from root

const BACKEND_URL = "http://localhost:8000";
const API_KEY = "test-key";

async function request(endpoint, method = "GET", body = null) {
  const url = `${BACKEND_URL}${endpoint}`;
  console.log(`Requesting ${method} ${url}`);
  try {
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`,
    };
    const options = {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    };

    const res = await fetch(url, options);
    if (!res.ok) {
      console.error(`Error ${res.status}: ${res.statusText}`);
      const text = await res.text();
      console.error("Body:", text);
      return null;
    }
    try {
      return await res.json();
    } catch (e) {
      console.log("Response was text/empty");
      return null;
    }
  } catch (e) {
    console.error("Fetch error:", e);
    return null;
  }
}

async function probe() {
  // Progress Check (Test User)
  const progress = await request(
    "/v1/agents/progress/test_user_id?format=json"
  );
  if (
    progress &&
    progress.choices &&
    progress.choices[0] &&
    progress.choices[0].message
  ) {
    console.log(
      "CONTENT_START:" +
        progress.choices[0].message.content.substring(0, 150) +
        ":CONTENT_END"
    );
  } else {
    console.log("NO_CONTENT_OR_NOT_LLM");
  }
}

probe();
