import Nav from "@/components/landing/Nav";
import Hero from "@/components/landing/Hero";
import Marquee from "@/components/landing/Marquee";
import Beams from "@/components/landing/Beams";
import Showcase from "@/components/landing/Showcase";
import Problem from "@/components/landing/Problem";
import HowItWorks from "@/components/landing/HowItWorks";
import Discovery from "@/components/landing/Circles";
import Scheduling from "@/components/landing/Scheduling";
import Tracking from "@/components/landing/Tracking";
import Safety from "@/components/landing/Safety";
import { FinalCta, Footer } from "@/components/landing/FinalCta";

export default function Home() {
  return (
    <main className="min-h-[var(--app-h)] overflow-x-clip">
      <Nav />
      <Hero />
      <Marquee />
      <Problem />
      <Beams />
      <Showcase />
      <HowItWorks />
      <Discovery />
      <Scheduling />
      <Tracking />
      <Safety />
      <FinalCta />
      <Footer />
    </main>
  );
}
