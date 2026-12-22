import { Bar } from "@/components/Bar";
import { Draw } from "@/components/Draw";
import { Get } from "@/components/Get";
import { Hero } from "@/components/Hero";
import { Home } from "@/components/Home";
import { Out } from "@/components/Out";
import { Say } from "@/components/Say";
import { Shots } from "@/components/Shots";
import { Stage } from "@/components/Stage";
import { Stop } from "@/components/Stop";
import { Tabs } from "@/components/Tabs";
import { Yours } from "@/components/Yours";

export default function Page() {
  return (
    <>
      <Bar />
      <main>
        <Hero />
        <Say />
        <Tabs />
        <Yours />
        <Out />
        <Stop />
        <Home />
        <Get />
      </main>
      <Shots />
      <Draw />
      <Stage />
    </>
  );
}
