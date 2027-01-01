import assert from "node:assert/strict";

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3098";

async function run() {
  // 1. Login
  const loginRes = await fetch(`${BASE_URL}/api/auth/demo`, { method: "POST" });
  assert.equal(loginRes.status, 200);
  const cookie = loginRes.headers.get("set-cookie").split(";")[0];

  // 2. Create project WITHOUT competitor/market notes to test AI hypothesis rule
  const projRes = await fetch(`${BASE_URL}/api/projects`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      company: "E2E Phase2 Fintech",
      product: "NovaPay Phase2",
      industry: "Fintech",
      businessGoal: "Test SWOT and Themes with verified quotes",
      targetUsers: "Students & Merchants",
      competitors: null,
      marketNotes: null,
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

  const fbRes = await fetch(`${BASE_URL}/api/projects/${project.id}/feedback`, {
    headers: { Cookie: cookie },
  });
  const { feedbackItems } = await fbRes.json();
  const feedbackById = new Map(feedbackItems.map((f) => [f.id, f]));

  // 4. Verify Themes generation is gated BEFORE SWOT approval
  const gatedThemesRes = await fetch(
    `${BASE_URL}/api/projects/${project.id}/themes`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ action: "generate" }),
    }
  );
  assert.equal(
    gatedThemesRes.status,
    400,
    "Themes generation must fail before SWOT is approved"
  );

  // 5. Generate SWOT
  const swotGenRes = await fetch(`${BASE_URL}/api/projects/${project.id}/swot`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ action: "generate" }),
  });
  assert.equal(swotGenRes.status, 201);
  const swotData = await swotGenRes.json();
  assert.ok(swotData.points.length >= 4, "Expected SWOT points across quadrants");
  assert.equal(swotData.run.status, "completed");

  // Verify Opportunities & Threats are flagged as hypotheses when no market notes supplied
  const oppsAndThreats = swotData.points.filter(
    (p) => p.quadrant === "opportunity" || p.quadrant === "threat"
  );
  assert.ok(oppsAndThreats.length > 0);
  assert.ok(
    oppsAndThreats.every((p) => p.isHypothesis === true),
    "Opportunities & Threats without competitor/market notes must be marked isHypothesis=true"
  );

  // Verify every quote in SWOT exists verbatim in its source feedback item
  for (const pt of swotData.points) {
    assert.equal(pt.mentionCount, pt.evidence.length);
    for (const ev of pt.evidence) {
      const src = feedbackById.get(ev.feedbackId);
      assert.ok(src, `Missing feedback item ${ev.feedbackId}`);
      assert.ok(
        src.cleanedText.includes(ev.quote),
        `SWOT quote not found verbatim in ${src.feedbackCode}: ${ev.quote}`
      );
    }
  }

  // 6. Approve first SWOT point & unlock SWOT gate
  const firstSwot = swotData.points[0];
  const approvePtRes = await fetch(
    `${BASE_URL}/api/projects/${project.id}/swot/${firstSwot.id}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ status: "approved" }),
    }
  );
  assert.equal(approvePtRes.status, 200);

  const approveGateRes = await fetch(
    `${BASE_URL}/api/projects/${project.id}/swot`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ action: "approve_gate", approved: true }),
    }
  );
  assert.equal(approveGateRes.status, 200);

  // 7. Generate Themes
  const themeGenRes = await fetch(
    `${BASE_URL}/api/projects/${project.id}/themes`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ action: "generate" }),
    }
  );
  assert.equal(themeGenRes.status, 201);
  const themeData = await themeGenRes.json();
  assert.ok(themeData.themes.length >= 4, "Expected clustered themes");

  // Verify every theme quote exists verbatim & counts match
  for (const t of themeData.themes) {
    assert.equal(t.mentionCount, t.verifiedQuotes.length);
    for (const q of t.verifiedQuotes) {
      const src = feedbackById.get(q.feedbackId);
      assert.ok(src);
      assert.ok(
        src.cleanedText.includes(q.quote),
        `Theme quote not found verbatim in ${src.feedbackCode}`
      );
    }
  }

  // 8. Test Rename, Merge, and Split
  const t1 = themeData.themes[0];
  const t2 = themeData.themes[1];
  const renameRes = await fetch(
    `${BASE_URL}/api/projects/${project.id}/themes/${t1.id}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ name: "Renamed Critical Theme", status: "approved" }),
    }
  );
  assert.equal(renameRes.status, 200);

  const mergeRes = await fetch(
    `${BASE_URL}/api/projects/${project.id}/themes`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        action: "merge",
        themeIds: [t1.id, t2.id],
        mergedName: "Merged Reliability & Lag",
        mergedDescription: "Combined reliability cluster",
      }),
    }
  );
  assert.equal(mergeRes.status, 200);
  const { theme: mergedTheme } = await mergeRes.json();
  assert.ok(mergedTheme.mentionCount >= Math.max(t1.mentionCount, t2.mentionCount));

  if (mergedTheme.verifiedQuotes.length >= 2) {
    const splitRes = await fetch(
      `${BASE_URL}/api/projects/${project.id}/themes`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({
          action: "split",
          themeId: mergedTheme.id,
          groupAName: "Split Group A",
          groupADescription: "First subset",
          groupAFeedbackIds: [mergedTheme.verifiedQuotes[0].feedbackId],
          groupBName: "Split Group B",
          groupBDescription: "Second subset",
        }),
      }
    );
    assert.equal(splitRes.status, 200);
    const splitData = await splitRes.json();
    assert.equal(splitData.themeA.mentionCount, 1);
    assert.equal(
      splitData.themeB.mentionCount,
      mergedTheme.verifiedQuotes.length - 1
    );
  }

  // 9. Verify SWOT & Themes pages return 200
  for (const route of [
    `/projects/${project.id}/swot`,
    `/projects/${project.id}/themes`,
  ]) {
    const pageRes = await fetch(`${BASE_URL}${route}`, {
      headers: { Cookie: cookie },
    });
    assert.equal(pageRes.status, 200, `Expected 200 for ${route}`);
  }

  // 10. Cleanup
  await fetch(`${BASE_URL}/api/projects/${project.id}`, {
    method: "DELETE",
    headers: { Cookie: cookie },
  });

  console.log("Phase 2 E2E verification passed (all assertions green)!");
}

run().catch((err) => {
  console.error("Phase 2 E2E failed:", err);
  process.exit(1);
});
