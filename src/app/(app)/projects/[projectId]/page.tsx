import { notFound } from "next/navigation";
import { ProjectWorkspace } from "@/components/projects/ProjectWorkspace";
import { PROJECTS } from "@/data/mock-projects";

export function generateStaticParams() {
  return PROJECTS.map((p) => ({ projectId: p.id }));
}

export default async function ProjectPage({ params }: PageProps<"/projects/[projectId]">) {
  const { projectId } = await params;
  if (!PROJECTS.some((p) => p.id === projectId)) notFound();
  return <ProjectWorkspace key={projectId} id={projectId} />;
}
