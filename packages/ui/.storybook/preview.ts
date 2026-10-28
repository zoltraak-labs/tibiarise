import type { Preview } from "@storybook/react";
import "../src/styles.css";

const preview: Preview = {
  globalTypes: {
    theme: {
      description: "Tema",
      toolbar: {
        title: "Tema",
        icon: "mirror",
        items: [
          { value: "light", title: "Claro" },
          { value: "dark", title: "Escuro" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: "dark",
  },
  decorators: [
    (Story, context) => {
      const dark = context.globals.theme !== "light";
      const root = document.documentElement;
      root.classList.toggle("dark", dark);
      document.body.style.background = dark ? "#0D0E10" : "#F2F2EF";
      document.body.style.color = dark ? "#F2F2EF" : "#15161A";
      return Story();
    },
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    options: {
      storySort: {
        order: ["Introduction", "*"],
      },
    },
  },
};

export default preview;
