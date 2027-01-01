import { NextResponse } from "next/server";
import { sampleRowsToCsv } from "@/lib/sample-data/voc-sample";

export async function GET() {
  // Include UTF-8 BOM so Hindi (Devanagari) renders properly when opened in Excel
  const csvWithBom = "\uFEFF" + sampleRowsToCsv();
  return new NextResponse(csvWithBom, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="novapay-sample-feedback-dummy-data.csv"',
    },
  });
}
