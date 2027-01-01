import assert from "node:assert/strict";

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3095";

async function run() {
  // 1. Login & create project
  const loginRes = await fetch(`${BASE_URL}/api/auth/demo`, { method: "POST" });
  assert.equal(loginRes.status, 200);
  const cookie = loginRes.headers.get("set-cookie").split(";")[0];

  const projRes = await fetch(`${BASE_URL}/api/projects`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      company: "E2E Phase5 Fintech",
      product: "NovaPay Phase5",
      industry: "Fintech",
      businessGoal: "Validate Evals, Scheduled Imports & Webhooks",
      targetUsers: "Students & Merchants",
    }),
  });
  assert.equal(projRes.status, 201);
  const { project } = await projRes.json();

  // 2. Reject < 50 manually tagged items on Evals
  const under50Res = await fetch(`${BASE_URL}/api/projects/${project.id}/evals`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      mode: "uploaded",
      datasetName: "Too Small",
      promptVersion: "v2.0-test",
      items: Array.from({ length: 10 }, (_, idx) => ({
        itemCode: `T-${idx}`,
        text: "Payment failed",
        expectedTheme: "Payment Reliability",
        expectedSentiment: "negative",
      })),
    }),
  });
  assert.equal(under50Res.status, 400, "Must reject evals with < 50 tagged items");

  // 3. Run 54-item sample eval & verify metrics + promptVersion
  const evalRes = await fetch(`${BASE_URL}/api/projects/${project.id}/evals`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      mode: "sample",
      promptVersion: "v2.1-e2e",
    }),
  });
  assert.equal(evalRes.status, 201);
  const { run: evalRun } = await evalRes.json();
  assert.equal(evalRun.totalItems, 54);
  assert.equal(evalRun.promptVersion, "v2.1-e2e");
  assert.equal(evalRun.quoteValidityRate, 100);
  assert.ok(evalRun.themePrecision >= 70);
  assert.ok(evalRun.themeRecall >= 70);
  assert.ok(evalRun.sentimentAccuracy >= 70);
  assert.ok(Array.isArray(evalRun.failures));

  // 4. Create Scheduled Import pointing to /api/sample-csv & trigger "Run Now"
  const schedCreate = await fetch(
    `${BASE_URL}/api/projects/${project.id}/schedules`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        action: "create_schedule",
        name: "Local Sample CSV Feed",
        connectorType: "csv_url",
        feedUrl: `${BASE_URL}/api/sample-csv`,
        cadence: "daily",
      }),
    }
  );
  assert.equal(schedCreate.status, 201);
  const { schedule } = await schedCreate.json();

  const schedRun = await fetch(
    `${BASE_URL}/api/projects/${project.id}/schedules`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        action: "run_schedule",
        scheduleId: schedule.id,
      }),
    }
  );
  assert.equal(schedRun.status, 200);
  const schedRunData = await schedRun.json();
  assert.equal(schedRunData.keptRows, 41);
  assert.equal(schedRunData.duplicatesRemoved, 3);
  assert.ok(schedRunData.piiMaskedTotal >= 6);

  // 5. Create Webhook integration & verify token auth + PII masking
  const integCreate = await fetch(
    `${BASE_URL}/api/projects/${project.id}/schedules`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        action: "create_integration",
        provider: "zendesk",
        label: "Zendesk Support Stream",
      }),
    }
  );
  assert.equal(integCreate.status, 201);
  const { integration } = await integCreate.json();

  const badWebhook = await fetch(
    `${BASE_URL}/api/integrations/webhook/${project.id}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-voc-token": "invalid-token",
      },
      body: JSON.stringify({ text: "Unauthorized test" }),
    }
  );
  assert.equal(badWebhook.status, 401);

  const okWebhook = await fetch(
    `${BASE_URL}/api/integrations/webhook/${project.id}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-voc-token": integration.webhookToken,
      },
      body: JSON.stringify({
        items: [
          {
            text: "Unique Zendesk webhook review: checkout timeout for jane.doe@example.com",
            rating: 2,
            source: "Zendesk",
            user_segment: "SMB Merchant",
          },
        ],
      }),
    }
  );
  assert.equal(okWebhook.status, 201);
  const okWebhookData = await okWebhook.json();
  assert.equal(okWebhookData.keptRows, 1);
  assert.equal(okWebhookData.piiMaskedTotal, 1);

  // 6. Verify all Phase 5 pages return 200
  for (const route of [
    `/projects/${project.id}/evals`,
    `/projects/${project.id}/integrations`,
    `/projects/${project.id}/report`,
  ]) {
    const pageRes = await fetch(`${BASE_URL}${route}`, {
      headers: { Cookie: cookie },
    });
    assert.equal(pageRes.status, 200, `Expected 200 for ${route}`);
  }

  // 7. Cleanup
  await fetch(`${BASE_URL}/api/projects/${project.id}`, {
    method: "DELETE",
    headers: { Cookie: cookie },
  });

  console.log("Phase 5 E2E verification passed (all assertions green)!");
}

run().catch((err) => {
  console.error("Phase 5 E2E failed:", err);
  process.exit(1);
});
