// ESLint flat config gốc — share rule cơ bản giữa backend (Node CJS) và frontend (Vite + React + TS).
// Mở rộng từng project bằng cách thêm overrides ở đây thay vì tạo file riêng cho từng workspace.

import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";

export default [
  // Bỏ qua build artifact + thư mục Prisma migrations (auto-gen).
  {
    ignores: [
      "**/node_modules/",
      "**/dist/",
      "**/build/",
      "**/coverage/",
      "backend/uploads/",
      "sql/prisma/migrations/**",
    ],
  },

  // Quy tắc chung
  js.configs.recommended,

  // Backend — CommonJS, Node globals
  {
    files: ["backend/**/*.js", "sql/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "commonjs",
      globals: { ...globals.node },
    },
    rules: {
      "no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
      "no-console": "off",
    },
  },

  // Frontend — TypeScript + React
  ...tseslint.configs.recommended.map((cfg) => ({
    ...cfg,
    files: ["frontend/src/**/*.{ts,tsx}"],
  })),
  {
    files: ["frontend/src/**/*.{ts,tsx}"],
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    languageOptions: {
      globals: { ...globals.browser },
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
];
