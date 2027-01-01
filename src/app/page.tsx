import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/data/auth";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/projects");
  }
  redirect("/login");
}
