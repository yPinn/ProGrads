import { ApiError } from "~/utils/api-error";

// Carries ApiError from SSR to the browser; the payload format rejects unknown classes.
export default definePayloadPlugin(() => {
  definePayloadReducer(
    "ApiError",
    (value) => value instanceof ApiError && [value.code, value.message, value.status],
  );
  definePayloadReviver(
    "ApiError",
    (args: ConstructorParameters<typeof ApiError>) => new ApiError(...args),
  );
});
