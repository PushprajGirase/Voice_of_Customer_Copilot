import assert from "node:assert/strict";

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3096";

async function run() {
  // 1. Login & create project
  const loginRes = await fetch(`${BASE_URL}/api/auth/demo`, { method: "POST" });
  assert.equal(loginRes.status, 200);
  const cookie = loginRes.headers.get("set-cookie").split(";")[0];

  const projRes = await fetch(`${BASE_URL}/api/projects`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      company: "E2E Phase4 Fintech",
      product: "NovaPay Phase4",
      industry: "Fintech",
      businessGoal: "Validate multi-framework prioritisation",
      targetUsers: "Students & Merchants",
    }),
  });
  assert.equal(projRes.status, 201);
  const { project } = await projRes.json();

  // 2. Import sample dataset, generate & approve SWOT + Themes + Opportunities
  await fetch(`${BASE_URL}/api/projects/${project.id}/import`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ mode: "sample" }),
  });

  const swotGen = await fetch(`${BASE_URL}/api/projects/${project.id}/swot`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ action: "generate" }),
  });
  const swotData = await swotGen.json();
  await fetch(
    `${BASE_URL}/api/projects/${project.id}/swot/${swotData.points[0].id}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ status: "approved" }),
    }
  );
  await fetch(`${BASE_URL}/api/projects/${project.id}/swot`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ action: "approve_gate", approved: true }),
  });

  const themeGen = await fetch(`${BASE_URL}/api/projects/${project.id}/themes`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ action: "generate" }),
  });
  const themeData = await themeGen.json();
  for (const t of themeData.themes.slice(0, 3)) {
    await fetch(`${BASE_URL}/api/projects/${project.id}/themes/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ status: "approved" }),
    });
  }

  const oppGen = await fetch(
    `${BASE_URL}/api/projects/${project.id}/opportunities`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ action: "generate" }),
    }
  );
  const oppData = await oppGen.json();
  assert.equal(oppData.opportunities.length, 3);

  // Set RICE effort on opp 0 & opp 1 so RICE scores differ
  const opp0 = oppData.opportunities[0];
  const opp1 = oppData.opportunities[1];
  const opp2 = oppData.opportunities[2];

  await fetch(`${BASE_URL}/api/projects/${project.id}/opportunities/${opp0.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      status: "approved",
      rice: {
        reach: 3000,
        reachOrigin: "Entered by user",
        impact: 3,
        impactOrigin: "Entered by user",
        confidence: 90,
        confidenceOrigin: "Entered by user",
        effort: 2,
        effortOrigin: "Entered by user",
      },
    }),
  });
  await fetch(`${BASE_URL}/api/projects/${project.id}/opportunities/${opp1.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      status: "approved",
      rice: {
        reach: 500,
        reachOrigin: "Entered by user",
        impact: 1,
        impactOrigin: "Entered by user",
        confidence: 70,
        confidenceOrigin: "Entered by user",
        effort: 2,
        effortOrigin: "Entered by user",
      },
    }),
  });
  await fetch(`${BASE_URL}/api/projects/${project.id}/opportunities/${opp2.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      status: "approved",
      rice: {
        reach: 1000,
        reachOrigin: "Entered by user",
        impact: 2,
        impactOrigin: "Entered by user",
        confidence: 80,
        confidenceOrigin: "Entered by user",
        effort: 2,
        effortOrigin: "Entered by user",
      },
    }),
  });

  // 3. Suggest ICE, MoSCoW, Value vs Effort, and Provisional Kano
  for (const fw of ["ice", "moscow", "value_vs_effort", "kano"]) {
    const res = await fetch(`${BASE_URL}/api/projects/${project.id}/frameworks`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ action: "suggest", framework: fw }),
    });
    assert.equal(res.status, 200, `Suggest ${fw} failed`);
  }

  // Verify Kano review-only classification is marked provisional
  const preSurveyRes = await fetch(
    `${BASE_URL}/api/projects/${project.id}/frameworks`,
    { headers: { Cookie: cookie } }
  );
  const preSurvey = await preSurveyRes.json();
  const kanoScoresPre = preSurvey.scores.filter((s) => s.framework === "kano");
  assert.ok(kanoScoresPre.every((k) => k.isProvisional === true));

  // 4. Override ICE on opp 1 to force a rank disagreement (high ICE, lower RICE)
  await fetch(`${BASE_URL}/api/projects/${project.id}/frameworks`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      action: "save",
      opportunityId: opp1.id,
      framework: "ice",
      inputs: {
        impact: 9,
        impactOrigin: "Entered by user",
        confidence: 9,
        confidenceOrigin: "Entered by user",
        ease: 10,
        easeOrigin: "Entered by user",
      },
    }),
  });

  // Override MoSCoW on opp 0 to "wont" so we verify user decision & tier conflict
  await fetch(`${BASE_URL}/api/projects/${project.id}/frameworks`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      action: "save",
      opportunityId: opp0.id,
      framework: "moscow",
      inputs: {
        suggestedBucket: "must",
        aiReason: "Critical issue",
        decidedBucket: "wont",
        decisionOrigin: "Entered by user",
      },
    }),
  });

  // 5. Load sample Kano survey & verify survey-backed items flip isProvisional -> false
  const kanoSampleRes = await fetch(
    `${BASE_URL}/api/projects/${project.id}/frameworks`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ action: "kano_sample" }),
    }
  );
  assert.equal(kanoSampleRes.status, 200);
  const kanoSampleData = await kanoSampleRes.json();
  assert.ok(kanoSampleData.kanoResponses.length === 15);
  assert.ok(
    kanoSampleData.scores.some(
      (s) => s.framework === "kano" && s.isProvisional === false
    ),
    "Survey-evaluated Kano items must have isProvisional=false"
  );
  assert.ok(
    kanoSampleData.comparison.some((c) => c.hasDisagreement === true),
    "Comparison view must detect framework disagreement"
  );

  // 6. Verify /prioritisation and /dashboard pages return 200
  for (const route of [
    `/projects/${project.id}/prioritisation`,
    `/projects/${project.id}/dashboard`,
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

  console.log("Phase 4 E2E verification passed (all assertions green)!");
}

run().catch((err) => {
  console.error("Phase 4 E2E failed:", err);
  process.exit(1);
});
