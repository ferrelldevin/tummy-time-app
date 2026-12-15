import js from "@eslint/js";
import jsxA11y from "eslint-plugin-jsx-a11y";
import security from "eslint-plugin-security";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/dist-e2e-next/**",
      "**/dist-demo/**",
      "**/dist-demo-preview/**",
      "**/coverage/**",
      "**/playwright-report/**",
      "**/test-results/**",
    ],
  },
  js.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // Plain JavaScript files (configs, scripts) are not part of any tsconfig.
    files: ["**/*.{js,mjs}"],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    ...jsxA11y.flatConfigs.recommended,
  },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    rules: {
      // Option change, not a rule turned off: allow exactly role="list" on <ul> and <ol>, which
      // the rule calls redundant. Why: Safari on iPhone with VoiceOver stops announcing a list
      // ("list, 4 items") when CSS hides its markers with list-style: none, unless it is inside
      // a <nav> or has an explicit role="list". WebKit does this on purpose and keeps it:
      // https://bugs.webkit.org/show_bug.cgi?id=122320 (comment 16) and
      // https://www.scottohara.me/blog/2019/01/12/lists-and-safari.html.
      // Every other redundant role is still an error; the rule's default for <nav> is kept.
      // src/list-semantics.test.ts checks which lists need it.
      "jsx-a11y/no-redundant-roles": ["error", { ul: ["list"], ol: ["list"] }],
    },
  },
  {
    files: ["apps/api/**/*.ts"],
    languageOptions: { globals: globals.node },
    ...security.configs.recommended,
  },
);
