import type React from "react";
import { AbsoluteFill, Html5Audio, staticFile } from "remotion";
import { Backdrop } from "./components/Backdrop";
import { Scene } from "./components/Scene";
import { COPY, type Lang } from "./copy";
import { Clipboard } from "./scenes/Clipboard";
import { CoreLoop } from "./scenes/CoreLoop";
import { Intro } from "./scenes/Intro";
import { Outro } from "./scenes/Outro";
import { Pairing } from "./scenes/Pairing";
import { Problem } from "./scenes/Problem";
import { SCENES } from "./theme";

export type VideoProps = { lang: Lang };

export const CompanionVideo: React.FC<VideoProps> = ({ lang }) => {
  const copy = COPY[lang];
  return (
    <AbsoluteFill style={{ backgroundColor: "#0D0E10" }}>
      <Backdrop />
      <Scene name="1 · Intro" {...SCENES.intro} push={0.03}>
        <Intro copy={copy} />
      </Scene>
      <Scene name="2 · Problem" {...SCENES.problem}>
        <Problem copy={copy} />
      </Scene>
      <Scene name="3 · Pairing" {...SCENES.pairing} push={0.03}>
        <Pairing copy={copy} />
      </Scene>
      <Scene name="4 · Core loop" {...SCENES.loop} push={0.03}>
        <CoreLoop copy={copy} />
      </Scene>
      <Scene name="5 · Clipboard" {...SCENES.clipboard} push={0.03}>
        <Clipboard copy={copy} />
      </Scene>
      <Scene name="6 · Outro" {...SCENES.outro} push={0.025} exit={false}>
        <Outro copy={copy} />
      </Scene>
      <Html5Audio src={staticFile("soundtrack.mp3")} />
    </AbsoluteFill>
  );
};
