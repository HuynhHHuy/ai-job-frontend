import { defineConfig } from "orval";

export default defineConfig({
  api: {
    input: {
      target: process.env.OPENAPI_SPEC ?? "../ai-job-backend/openapi.json",
    },
    output: {
      mode: "tags-split",
      target: "src/lib/api/generated/endpoints.ts",
      schemas: "src/lib/api/generated/model",
      client: "react-query",
      httpClient: "fetch",
      clean: true,
      override: {
        fetch: {
          // apiFetch throws ApiError on non-2xx, so hooks resolve directly to T.
          includeHttpResponseReturnType: false,
        },
        mutator: {
          path: "./src/lib/api/mutator.ts",
          name: "apiFetch",
        },
      },
    },
  },
});
