import { createFileRoute } from "@tanstack/react-router";
import { Builder } from "../components/home/builder.tsx";
import { Console } from "../components/home/console/console.tsx";
import { Engineering } from "../components/home/engineering.tsx";
import { Hall } from "../components/home/hall.tsx";
import { Install } from "../components/home/install.tsx";
import { Projects } from "../components/home/projects.tsx";
import { Review } from "../components/home/review.tsx";
import { Rules } from "../components/home/rules.tsx";
import { SiteFooter } from "@42space/ui/siteFooter.tsx";
import { pageHead } from "@42space/ui/head.ts";
import { site } from "@42space/ui/site.ts";

export const Route = createFileRoute("/")({
  head: () => pageHead({ title: site.title, description: site.description, url: site.url }),
  component: Home,
});

function Home() {
  return (
    <div className="home">
      <main id="main" tabIndex={-1}>
        <Hall />
        <Builder />
        <Console />
        <Projects />
        <Review />
        <Rules />
        <Engineering />
        <Install />
      </main>
      <SiteFooter />
    </div>
  );
}
