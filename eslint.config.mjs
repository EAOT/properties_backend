import globals from "globals";
import { defineConfig } from "eslint/config";

export default defineConfig([
  { 
    files: ["PrincipalProject/**/*.js", "WorkersProject/**/*.js"],
    
    languageOptions: { 
      sourceType: "module",
      globals: {
        ...globals.node,
      },
    },

    rules: {
      "indent": ["warn", 2],
      "semi": ["warn", "always"],
      "comma-spacing": ["warn", {before: false, after: true}],
    }
  },
]);
