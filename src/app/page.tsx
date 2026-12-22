import { Answers } from "@/components/Answers";
import { Bar } from "@/components/Bar";
import { Get } from "@/components/Get";
import { Hero } from "@/components/Hero";
import { Louder } from "@/components/Louder";
import { Model } from "@/components/Model";
import { Stage } from "@/components/Stage";
import { Stop } from "@/components/Stop";
import { Tabs } from "@/components/Tabs";

export default function Page() {
  return (
    <>
      <Bar />
      <main>
        <Hero />
        <Louder />
        <Tabs />
        <Stop />
        <Model />
        <Answers />
        <Get />
      </main>
      <Stage />
    </>
  );
}
