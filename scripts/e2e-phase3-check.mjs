import assert from "node:assert/strict";

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3097";

async function run() {
  // 1. Login
  const loginRes = await fetch(`${BASE_URL}/api/auth/demo`, { method: "POST" });
  assert.equal(loginRes.status, 200);
  const cookie = loginRes.headers.get("set-cookie").split(";")[0];

  // 2. Create project
  const projRes = await fetch(`${BASE_URL}/api/projects`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      company: "E2E Phase3 Fintech",
      product: "NovaPay MVP",
      industry: "Fintech",
      businessGoal: "Validate full MVP end-to-end",
      targetUsers: "Students & Merchants",
      competitors: "PhonePe, Google Pay",
      marketNotes: "UPI Lite growth",
    }),
  });
  assert.equal(projRes.status, 201);
  const { project } = await projRes.json();

  // 3. Import sample dataset
  const impRes = await fetch(`${BASE_URL}/api/projects/${project.id}/import`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ mode: "sample" }),
  });
  assert.equal(impRes.status, 201);

  // 4. Generate & approve SWOT
  const swotGen = await fetch(`${BASE_URL}/api/projects/${project.id}/swot`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ action: "generate" }),
  });
  assert.equal(swotGen.status, 201);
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

  // 5. Cluster & approve 2 themes
  const themeGen = await fetch(`${BASE_URL}/api/projects/${project.id}/themes`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ action: "generate" }),
  });
  assert.equal(themeGen.status, 201);
  const themeData = await themeGen.json();
  for (const t of themeData.themes.slice(0, 3)) {
    await fetch(`${BASE_URL}/api/projects/${project.id}/themes/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ status: "approved" }),
    });
  }

  // 6. Generate Opportunities from approved themes
  const oppGen = await fetch(
    `${BASE_URL}/api/projects/${project.id}/opportunities`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ action: "generate" }),
    }
  );
  assert.equal(oppGen.status, 201);
  const oppData = await oppGen.json();
  assert.equal(oppData.opportunities.length, 3);

  // Verify Effort starts null (must be entered by user) -> calculatedScore is null
  assert.equal(oppData.scores[0].calculatedScore, null);

  // 7. Enter Effort for opp 0 & verify exact RICE calculation: (Reach * Impact * Conf%) / Effort
  const opp0 = oppData.opportunities[0];
  const score0 = oppData.scores.find((s) => s.opportunityId === opp0.id);
  const updatedRice = {
    ...score0.inputs,
    reach: 2000,
    reachOrigin: "Entered by user",
    impact: 2,
    impactOrigin: "Entered by user",
    confidence: 80,
    confidenceOrigin: "Entered by user",
    effort: 2,
    effortOrigin: "Entered by user",
  };
  const patchOppRes = await fetch(
    `${BASE_URL}/api/projects/${project.id}/opportunities/${opp0.id}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ status: "approved", rice: updatedRice }),
    }
  );
  assert.equal(patchOppRes.status, 200);
  const patchOppData = await patchOppRes.json();
  assert.equal(patchOppData.score.calculatedScore, 1600);

  // Approve opp 1 (keep opp 2 pending to verify only approved items enter Roadmap & Report)
  const opp1 = oppData.opportunities[1];
  await fetch(
    `${BASE_URL}/api/projects/${project.id}/opportunities/${opp1.id}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ status: "approved" }),
    }
  );

  // 8. Generate Roadmap from approved Opportunities & approve 1 item
  const roadGen = await fetch(
    `${BASE_URL}/api/projects/${project.id}/roadmap`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ action: "generate" }),
    }
  );
  assert.equal(roadGen.status, 201);
  const roadData = await roadGen.json();
  assert.equal(roadData.items.length, 2, "Only the 2 approved opportunities should appear");

  await fetch(
    `${BASE_URL}/api/projects/${project.id}/roadmap/${roadData.items[0].id}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ status: "approved" }),
    }
  );

  // 9. Log PDF download & inspect Report payload (Only approved items appear!)
  const logRep = await fetch(`${BASE_URL}/api/projects/${project.id}/report`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      title: "E2E MVP Report",
      summaryStats: { approvedRoadmap: 1 },
    }),
  });
  assert.equal(logRep.status, 201);

  const repGet = await fetch(`${BASE_URL}/api/projects/${project.id}/report`, {
    headers: { Cookie: cookie },
  });
  assert.equal(repGet.status, 200);
  const repData = await repGet.json();
  assert.equal(repData.approvedSwot.length, 1);
  assert.equal(repData.approvedThemes.length, 3);
  assert.equal(repData.approvedOpportunities.length, 2);
  assert.equal(repData.approvedRoadmap.length, 1);
  assert.equal(repData.metrics.reportDownloadsCount, 1);
  assert.ok(repData.metrics.minutesFromUploadToApprovedRoadmap !== null);

  // 10. Verify all Phase 3 pages return 200
  for (const route of [
    `/projects/${project.id}/opportunities`,
    `/projects/${project.id}/dashboard`,
    `/projects/${project.id}/roadmap`,
    `/projects/${project.id}/report`,
  ]) {
    const pageRes = await fetch(`${BASE_URL}${route}`, {
      headers: { Cookie: cookie },
    });
    assert.equal(pageRes.status, 200, `Expected 200 for ${route}`);
  }

  // 11. Cleanup
  await fetch(`${BASE_URL}/api/projects/${project.id}`, {
    method: "DELETE",
    headers: { Cookie: cookie },
  });

  console.log("Phase 3 MVP E2E verification passed (all assertions green)!");
}

run().catch((err) => {
  console.error("Phase 3 E2E failed:", err);
  process.exit(1);
});
