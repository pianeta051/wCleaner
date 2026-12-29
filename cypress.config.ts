import { defineConfig } from "cypress";
import svgr from "vite-plugin-svgr";

import {
  TEST_API_URL,
  TEST_ADMIN_QUERIES_URL,
  TEST_STORAGE_API_URL,
} from "./cypress/support/constants";

export default defineConfig({
  e2e: {
    setupNodeEvents(on, config) {
      // Implement node event listeners here.
    },

    baseUrl: "http://localhost:3000",

    videosFolder: "cypress/videos/e2e",

    screenshotsFolder: "cypress/screenshots/e2e",
  },

  component: {
    devServer: {
      framework: "react",

      bundler: "vite",

      viteConfig: {
        plugins: [svgr()],
        define: {
          "import.meta.env.VITE_API_URL": JSON.stringify(TEST_API_URL),

          "import.meta.env.VITE_ADMIN_QUERIES_URL": JSON.stringify(
            TEST_ADMIN_QUERIES_URL
          ),

          "import.meta.env.VITE_STORAGE_API_URL":
            JSON.stringify(TEST_STORAGE_API_URL),
        },
      },
    },

    videosFolder: "cypress/videos/component",

    screenshotsFolder: "cypress/screenshots/component",

    viewportHeight: 1000,

    viewportWidth: 1000,

    setupNodeEvents(on, config) {
      on("before:browser:launch", (browser, launchOptions) => {
        if (browser.family === "chromium") {
          launchOptions.args.push("--js-flags=--max-old-space-size=3500");
        }

        return launchOptions;
      });

      return config;
    },
  },
});
