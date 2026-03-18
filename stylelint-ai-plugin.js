import stylelint from "stylelint";

const ruleName = "ai/no-deprecated-insecure-css";
const messages = stylelint.utils.ruleMessages(ruleName, {
  forbiddenDecl: (prop, value) =>
    `Avoid deprecated/insecure CSS pattern: ${prop}: ${value}`,
  forbiddenAtRule: (name) =>
    `Avoid deprecated CSS at-rule: @${name} (often discouraged; prefer modern alternatives).`,
});

// Patterns that show up in old snippets and LLM suggestions.
const FORBIDDEN_DECLS = [
  // Old IE behaviors / bindings
  { prop: "behavior", value: /url\(/i },
  { prop: "-ms-behavior", value: /url\(/i },
  { prop: "-moz-binding", value: /url\(/i },

  // IE filter injections / legacy syntax
  { prop: "filter", value: /progid:/i },
  { prop: "-ms-filter", value: /progid:/i },

  // Old CSS expressions (IE)
  { prop: /.+/, value: /expression\s*\(/i },
];

const FORBIDDEN_AT_RULES = new Set(["import"]);
function isAllowedImport(atRule) {
  if (atRule.name?.toLowerCase?.() !== "import") return false;
  const params = String(atRule.params ?? "").trim();
  // Tailwind v4 canonical entrypoint is `@import "tailwindcss";`.
  // Allow that import while still blocking other @import patterns.
  return /tailwindcss/i.test(params);
}

const ruleImpl = (primaryOption) => {
  return (root, result) => {
    const validOptions = stylelint.utils.validateOptions(result, ruleName, {
      actual: primaryOption,
      possible: [true],
    });
    if (!validOptions || primaryOption !== true) return;

    root.walkAtRules((atRule) => {
      if (FORBIDDEN_AT_RULES.has(atRule.name?.toLowerCase?.())) {
        if (isAllowedImport(atRule)) return;
        stylelint.utils.report({
          ruleName,
          result,
          node: atRule,
          message: messages.forbiddenAtRule(atRule.name),
        });
      }
    });

    root.walkDecls((decl) => {
      const prop = decl.prop || "";
      const value = decl.value || "";
      for (const pat of FORBIDDEN_DECLS) {
        const propMatch =
          typeof pat.prop === "string" ? pat.prop === prop : pat.prop.test(prop);
        const valueMatch = pat.value.test(value);
        if (propMatch && valueMatch) {
          stylelint.utils.report({
            ruleName,
            result,
            node: decl,
            message: messages.forbiddenDecl(prop, value),
          });
          break;
        }
      }
    });
  };
};

ruleImpl.ruleName = ruleName;
ruleImpl.messages = messages;

export default stylelint.createPlugin(ruleName, ruleImpl);
export { ruleName, messages };

