import type React from "react";
import { Composition } from "remotion";
import { DURATION, FPS, HEIGHT, WIDTH } from "./theme";
import { CompanionVideo, type VideoProps } from "./Video";

export const Root: React.FC = () => (
  <>
    <Composition
      id="companion-pt"
      component={CompanionVideo}
      durationInFrames={DURATION}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={{ lang: "pt" } satisfies VideoProps}
    />
    <Composition
      id="companion-en"
      component={CompanionVideo}
      durationInFrames={DURATION}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={{ lang: "en" } satisfies VideoProps}
    />
  </>
);
