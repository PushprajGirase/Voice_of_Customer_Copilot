import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/data/auth";
import {
  createProjectForUser,
  listProjectsForUser,
} from "@/lib/data/repository";

const ProjectCreateSchema = z.object({
  company: z.string().min(1, "Company name is required.").max(140),
  product: z.string().min(1, "Product name is required.").max(140),
  industry: z.string().min(1, "Industry is required.").max(140),
  businessGoal: z.string().min(3, "Business goal is required.").max(1000),
  targetUsers: z.string().min(3, "Target users are required.").max(1000),
  competitors: z.string().max(1000).optional().nullable(),
  marketNotes: z.string().max(3000).optional().nullable(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const projects = await listProjectsForUser(user.id);
    return NextResponse.json({ projects });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load projects." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = ProjectCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid project details." },
        { status: 400 }
      );
    }

    const project = await createProjectForUser(user.id, parsed.data);
    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create project." },
      { status: 500 }
    );
  }
}
