import assert from "node:assert/strict";

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3099";

async function run() {
  // 1. Unauthenticated access to /api/projects must be rejected with 401
  const unauthRes = await fetch(`${BASE_URL}/api/projects`);
  assert.equal(unauthRes.status, 401, "Expected 401 when unauthenticated");

  // 2. Demo login sets session cookie
  const loginRes = await fetch(`${BASE_URL}/api/auth/demo`, {
    method: "POST",
  });
  assert.equal(loginRes.status, 200, "Demo login should succeed");
  const setCookie = loginRes.headers.get("set-cookie");
  assert.ok(setCookie, "Expected session cookie on login");
  const cookieHeader = setCookie.split(";")[0];

  // 3. Create project
  const createRes = await fetch(`${BASE_URL}/api/projects`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
    },
    body: JSON.stringify({
      company: "E2E Test Fintech",
      product: "E2E UPI App",
      industry: "Fintech",
      businessGoal: "Validate Phase 1 E2E flow",
      targetUsers: "Indian retail & SMB users",
      competitors: "PhonePe, GPay",
      marketNotes: "Sample notes",
    }),
  });
  assert.equal(createRes.status, 201, "Project creation should return 201");
  const { project } = await createRes.json();
  assert.ok(project?.id, "Created project must have an id");

  // 4. Import sample dataset (44 rows -> 3 duplicates removed -> 41 kept)
  const importRes = await fetch(`${BASE_URL}/api/projects/${project.id}/import`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
    },
    body: JSON.stringify({ mode: "sample" }),
  });
  assert.equal(importRes.status, 201, "Sample import should return 201");
  const importData = await importRes.json();
  assert.equal(importData.cleaningSummary.totalRows, 44);
  assert.equal(importData.cleaningSummary.duplicatesRemoved, 3);
  assert.equal(importData.cleaningSummary.keptRows, 41);
  assert.ok(
    importData.cleaningSummary.piiMaskedTotal >= 6,
    "Expected at least 6 PII items masked"
  );

  // 5. Fetch feedback items & verify Hindi/Hinglish + PII redaction + Feedback IDs
  const fbRes = await fetch(`${BASE_URL}/api/projects/${project.id}/feedback`, {
    headers: { Cookie: cookieHeader },
  });
  assert.equal(fbRes.status, 200);
  const fbData = await fbRes.json();
  assert.equal(fbData.feedbackItems.length, 41);
  assert.equal(fbData.feedbackItems[0].feedbackCode, "FB-001");
  assert.ok(
    fbData.feedbackItems.some((f) => f.languageHint === "hindi"),
    "Expected Hindi Devanagari feedback item"
  );
  assert.ok(
    fbData.feedbackItems.some((f) => f.languageHint === "hinglish"),
    "Expected Hinglish feedback item"
  );
  assert.ok(
    fbData.feedbackItems.every(
      (f) =>
        !f.cleanedText.includes("rahul.sharma@example.com") &&
        !f.cleanedText.includes("98765")
    ),
    "Expected zero unmasked sample PII in persisted feedback"
  );

  // 6. Verify page routes return 200 when authenticated
  for (const route of [
    "/projects",
    `/projects/${project.id}/setup`,
    `/projects/${project.id}/import`,
    `/projects/${project.id}/feedback`,
  ]) {
    const pageRes = await fetch(`${BASE_URL}${route}`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(pageRes.status, 200, `Expected 200 for ${route}`);
  }

  // 7. Clean up E2E test project
  const delRes = await fetch(`${BASE_URL}/api/projects/${project.id}`, {
    method: "DELETE",
    headers: { Cookie: cookieHeader },
  });
  assert.equal(delRes.status, 200, "Cleanup delete should return 200");

  console.log("Phase 1 E2E verification passed (all assertions green)!");
}

run().catch((err) => {
  console.error("E2E check failed:", err);
  process.exit(1);
});
