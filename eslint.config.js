import js from "@eslint/js";
import vue from "eslint-plugin-vue";
import vueParser from "vue-eslint-parser";
import tseslint from "typescript-eslint";

/** @type {import("eslint").Linter.FlatConfig[]} */
export default [
  {
    ignores: ["node_modules/**", "dist/**", "build/**", "coverage/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  // Allow CommonJS config/plugin files in this repo.
  {
    files: ["**/*.cjs"],
    languageOptions: {
      sourceType: "commonjs",
      globals: {
        module: "readonly",
        require: "readonly",
        exports: "readonly",
        __dirname: "readonly",
        __filename: "readonly",
      },
    },
  },
  {
    files: ["**/*.{js,mjs,cjs,jsx,ts,tsx,vue}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parser: vueParser,
      parserOptions: {
        parser: tseslint.parser,
        extraFileExtensions: [".vue"],
        ecmaVersion: "latest",
        sourceType: "module",
      },
      globals: {
        window: "readonly",
        document: "readonly",
        setTimeout: "readonly",
        clearTimeout: "readonly",
        requestAnimationFrame: "readonly",
        cancelAnimationFrame: "readonly",
        HTMLElement: "readonly",
      },
    },
    plugins: {
      vue,
      // Local "AI hallucination guardrails" rules.
      ai: {
        rules: {
          /**
           * Flags common insecure patterns often suggested by LLMs:
           * - eval(...)
           * - new Function(...)
           * - setTimeout("string"), setInterval("string")
           */
          "no-unsafe-dynamic-code": {
            meta: {
              type: "problem",
              docs: {
                description:
                  "Disallow eval/Function and timer string arguments (insecure, frequently hallucinated as 'quick fix').",
              },
              schema: [],
              messages: {
                noEval: "Do not use eval().",
                noFunction: "Do not use the Function constructor.",
                noTimerString:
                  "Do not pass a string to {{name}}(); pass a function instead.",
              },
            },
            create(context) {
              return {
                CallExpression(node) {
                  if (node.callee?.type === "Identifier") {
                    if (node.callee.name === "eval") {
                      context.report({ node, messageId: "noEval" });
                      return;
                    }

                    if (
                      (node.callee.name === "setTimeout" ||
                        node.callee.name === "setInterval") &&
                      node.arguments?.[0]?.type === "Literal" &&
                      typeof node.arguments[0].value === "string"
                    ) {
                      context.report({
                        node: node.arguments[0],
                        messageId: "noTimerString",
                        data: { name: node.callee.name },
                      });
                    }
                  }
                },
                NewExpression(node) {
                  if (node.callee?.type === "Identifier") {
                    if (node.callee.name === "Function") {
                      context.report({ node, messageId: "noFunction" });
                    }
                  }
                },
              };
            },
          },

          /**
           * Blocks Node.js crypto APIs deprecated for security reasons.
           * Common hallucination: "crypto.createCipher('aes-256-cbc', password)".
           */
          "no-deprecated-node-crypto": {
            meta: {
              type: "problem",
              docs: {
                description:
                  "Disallow deprecated crypto APIs like createCipher/createDecipher and legacy pbkdf2 patterns.",
              },
              schema: [],
              messages: {
                noCreateCipher:
                  "Do not use crypto.{{name}}; it is deprecated/insecure. Use createCipheriv/createDecipheriv with an IV and authenticated encryption (e.g. AES-GCM).",
              },
            },
            create(context) {
              return {
                MemberExpression(node) {
                  // Match crypto.createCipher / crypto.createDecipher even if not imported.
                  if (
                    node.object?.type === "Identifier" &&
                    node.object.name === "crypto" &&
                    node.property?.type === "Identifier"
                  ) {
                    const name = node.property.name;
                    if (name === "createCipher" || name === "createDecipher") {
                      context.report({
                        node,
                        messageId: "noCreateCipher",
                        data: { name },
                      });
                    }
                  }
                },
              };
            },
          },
        },
      },
    },
    rules: {
      ...js.configs.recommended.rules,
      ...vue.configs["flat/recommended"].rules,

      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }
      ],

      // Guardrails for common deprecated/insecure patterns frequently suggested by LLMs.
      "ai/no-unsafe-dynamic-code": "error",
      "ai/no-deprecated-node-crypto": "error",

      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "request",
              message:
                "The 'request' package is deprecated. Use fetch/undici/axios.",
            },
            {
              name: "node-fetch",
              message:
                "On Node 18+, prefer built-in fetch/undici unless you have a strong reason.",
            },
          ],
          patterns: [
            {
              group: ["crypto-js"],
              message:
                "Avoid crypto-js for security-sensitive code unless vetted. Prefer Node/WebCrypto primitives.",
            },
          ],
        },
      ],
      "no-restricted-properties": [
        "error",
        {
          object: "Math",
          property: "random",
          message:
            "Do not use Math.random() for security-sensitive randomness. Use crypto.getRandomValues()/crypto.randomUUID()/crypto.randomBytes().",
        },
      ],

      "vue/multi-word-component-names": "off"
    },
  },
];

