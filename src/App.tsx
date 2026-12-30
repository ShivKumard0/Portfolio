import { ToastProvider } from "./ui/Toast";
import { CommandPalette } from "./ui/CommandPalette";
import { Border } from "./ui/Cloth";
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
import { FAQ } from "./sections/FAQ";
import { Contact } from "./sections/Contact";
import { galleryPhotos } from "./data/content";

export default function App() {
  return (
    <ToastProvider>
      <CommandPalette />
      <Nav />
      <main>
        <Hero />
        <Border />
        <Metrics />
        <CaseStudies />
        <About />
        <HowIThink />
        <Projects />
        <Research />
        <Journey />
        <Border dyes={["lac", "turmeric"]} />
        <Gallery photos={galleryPhotos} />
        <Skills />
        <FAQ />
      </main>
      <Contact />
    </ToastProvider>
  );
}
