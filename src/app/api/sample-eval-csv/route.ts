import { NextResponse } from "next/server";
import { sampleEvalItemsToCsv } from "@/lib/sample-data/eval-sample";

export async function GET() {
  const csvWithBom = "\uFEFF" + sampleEvalItemsToCsv();
  return new NextResponse(csvWithBom, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="novapay-sample-54-eval-dummy-data.csv"',
    },
  });
}
