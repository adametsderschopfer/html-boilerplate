import eslint from "@eslint/js";
import tseslint from "typescript-eslint";
import eslintConfigPrettier from "eslint-config-prettier";
import prettierPlugin from "eslint-plugin-prettier";

export default [
    {
        ignores: ["dist/**", "node_modules/**", "*.config.*", "*.cjs", "*.js"],
    },
    eslintConfigPrettier,
    ...tseslint.config(eslint.configs.recommended, tseslint.configs.recommended),
    {
        plugins: {
            prettier: prettierPlugin,
        },
        rules: {
            "@typescript-eslint/no-explicit-any": "off",
            "@typescript-eslint/ban-ts-comment": "off",
            "prettier/prettier": "error",
        },
    },
];
