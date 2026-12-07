import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";
import js from "@eslint/js";

// eslint-config-next 15 ships eslintrc configs only; ODY-588 swaps to native flat exports.
const compat = new FlatCompat({
  baseDirectory: dirname(fileURLToPath(import.meta.url)),
});

const eslintConfig = [
  {
    ignores: [
      ".next/**",
      ".swc/**",
      "node_modules/**",
      "out/**",
      "build/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
      "blob-report/**",
      "playwright/.cache/**",
      "next-env.d.ts",
    ],
  },
  // Core rules root CI enforced before this change; must come before next/typescript's TS overrides.
  js.configs.recommended,
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "react/react-in-jsx-scope": "off",
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
      "react/no-unescaped-entities": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { varsIgnorePattern: "^_", argsIgnorePattern: "^_" },
      ],
      "@next/next/no-img-element": "warn",
      "react/jsx-key": "error",
      "prefer-const": "error",
      "@typescript-eslint/no-wrapper-object-types": "error",
      "@typescript-eslint/no-unused-expressions": "error",
    },
    settings: { react: { version: "detect" } },
  },
  {
    files: ["components/ui/blocknote/blocks/**"],
    rules: { "react-hooks/exhaustive-deps": "warn" },
  },
];

export default eslintConfig;
