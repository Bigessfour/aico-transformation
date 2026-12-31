import js from "@eslint/js";
import tseslint from "typescript-eslint";
import globals from "globals";

const featureImportRestriction = {
  files: ["features/**/src/**/*.{ts,tsx}", "features/**/tests/**/*.{ts,tsx}"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: ["**/features/*/**", "../../*/src/**", "../../../*/src/**"],
            message:
              "Import other features only through shared/. Cross-feature imports are forbidden.",
          },
        ],
      },
    ],
  },
};

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    ignores: ["**/dist/**", "**/node_modules/**", "apps/portal/dist/**", "infra/cdk/cdk.out/**"],
  },
  {
    files: ["**/*.{js,mjs,cjs,ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.node, ...globals.browser },
    },
  },
  featureImportRestriction,
  {
    files: ["apps/portal/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
);