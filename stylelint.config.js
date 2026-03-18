import aiPlugin from "./stylelint-ai-plugin.js";

export default {
  extends: ["stylelint-config-standard"],
  plugins: [aiPlugin],
  rules: {
    // "AI hallucination" guardrails (deprecated/insecure CSS patterns).
    "ai/no-deprecated-insecure-css": true,

    // Additional safety/maintainability nudges.
    "declaration-no-important": true,
    "import-notation": "string",
    "no-duplicate-selectors": true,
  },
  ignoreFiles: ["**/node_modules/**", "**/dist/**", "**/build/**"],
};

