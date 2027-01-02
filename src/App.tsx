import { ToastProvider } from "./ui/Toast";
import { CommandPalette } from "./ui/CommandPalette";
import { Border } from "./ui/Cloth";
import { Thread } from "./ui/thread/Thread";
import { Arrive } from "./ui/arrive";
import { Ground } from "./ui/ground/Ground";
import { Hands } from "./ui/cursor/Hands";
import { Safe, SafeSection } from "./ui/Safe";
import { Settle } from "./ui/stage/Settle";
import { Nav } from "./sections/Nav";
import { Hero } from "./sections/Hero";
import { Metrics } from "./sections/Metrics";
import { About } from "./sections/About";
import { HowIThink } from "./sections/HowIThink";
import { CaseStudies } from "./sections/CaseStudies";
import { Projects } from "./sections/Projects";
import { Research } from "./sections/Research";
import { Journey } from "./sections/Journey";
import { Skills } from "./sections/Skills";
import { Gallery } from "./sections/Gallery";
import { Contact } from "./sections/Contact";
import { FAQ } from "./sections/FAQ";
import { galleryPhotos } from "./data/content";

export default function App() {
  return (
    <ToastProvider>
      <Safe>
        <CommandPalette />
      </Safe>
      <Safe>
        <Nav />
      </Safe>
      <main id="main" className="relative">
        <SafeSection id="top" name="Shiv Kumar">
          <Hero />
        </SafeSection>
        <Border />
        <SafeSection name="Results">
          <Metrics />
        </SafeSection>
        <SafeSection id="work">
          <CaseStudies />
        </SafeSection>
        <SafeSection id="about">
          <About />
        </SafeSection>
        <SafeSection id="thinking">
          <HowIThink />
        </SafeSection>
        <SafeSection id="projects">
          <Projects />
        </SafeSection>
        <SafeSection id="research">
          <Research />
        </SafeSection>
        <SafeSection id="journey">
          <Journey />
        </SafeSection>
        <Border dyes={["lac", "turmeric"]} flip />
        <SafeSection id="gallery">
          <Gallery photos={galleryPhotos} />
        </SafeSection>
        <Border dyes={["lac", "turmeric"]} />
        <SafeSection id="skills">
          <Skills />
        </SafeSection>
        <SafeSection id="faq">
          <FAQ />
        </SafeSection>
        <SafeSection id="contact">
          <Contact />
        </SafeSection>
        {/* All of these draw over or behind the sections. They add no height and wrap nothing. */}
        <Safe>
          <Thread />
        </Safe>
        <Safe>
          <Arrive />
        </Safe>
        <Safe>
          <Ground />
        </Safe>
        <Safe>
          <Hands />
          <Settle />
        </Safe>
      </main>
    </ToastProvider>
  );
}
