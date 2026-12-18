import { client } from "./generated/client.gen";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:8000";

client.setConfig({
  baseUrl: API_BASE_URL,
});

export * from "./generated/sdk.gen";
export type * from "./generated/types.gen";
export { client };
