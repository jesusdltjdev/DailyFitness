import { defineConfig } from "@hey-api/openapi-ts";

// Isolated package: openapi-ts needs the TypeScript JS compiler API, which TS 7.0 does not ship.
export default defineConfig({
  input: "../../openapi.json",
  output: "../../apps/web/src/api/generated",
});
