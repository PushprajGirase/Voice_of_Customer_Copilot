import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/data/auth";
import { importAndCleanFeedback } from "@/lib/data/repository";
import {
  SAMPLE_FEEDBACK_ROWS,
  SAMPLE_DATASET_LABEL,
  sampleRowsToCsv,
} from "@/lib/sample-data/voc-sample";

const ImportRequestSchema = z.object({
  mode: z.enum(["mapped", "sample"]).default("mapped"),
  filename: z.string().min(1).max(200).optional(),
  sourceType: z.enum(["csv", "xlsx", "paste", "sample"]).optional(),
  mapping: z
    .object({
      text: z.string().min(1, "Feedback text column is required."),
      date: z.string().optional(),
      rating: z.string().optional(),
      source: z.string().optional(),
      userSegment: z.string().optional(),
    })
    .optional(),
  rows: z.array(z.record(z.unknown())).optional(),
  rawFileContent: z.string().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: projectId } = await context.params;

  try {
    const body = await request.json();
    const parsed = ImportRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid import payload." },
        { status: 400 }
      );
    }

    if (parsed.data.mode === "sample") {
      const result = await importAndCleanFeedback({
        userId: user.id,
        projectId,
        filename: `${SAMPLE_DATASET_LABEL}.csv`,
        sourceType: "sample",
        mapping: {
          text: "feedback_text",
          date: "date",
          rating: "rating",
          source: "source",
          userSegment: "user_segment",
        },
        rows: SAMPLE_FEEDBACK_ROWS,
        rawFileContent: sampleRowsToCsv(),
      });
      return NextResponse.json(result, { status: 201 });
    }

    if (!parsed.data.mapping || !parsed.data.rows || parsed.data.rows.length === 0) {
      return NextResponse.json(
        { error: "Please upload or paste at least one feedback row and map the text column." },
        { status: 400 }
      );
    }

    const result = await importAndCleanFeedback({
      userId: user.id,
      projectId,
      filename: parsed.data.filename ?? "uploaded-feedback.csv",
      sourceType: parsed.data.sourceType ?? "csv",
      mapping: parsed.data.mapping,
      rows: parsed.data.rows as Record<string, string | number | boolean | null | undefined>[],
      rawFileContent: parsed.data.rawFileContent,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to import feedback.";
    const status = message.includes("not found") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
