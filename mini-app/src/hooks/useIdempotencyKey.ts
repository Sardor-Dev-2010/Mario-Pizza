/**Reusable idempotency key holder for attendance mutations.

A key is created once per business action and reused across network retries.
It is released only after a confirmed success or an explicit reset.
*/

import { useRef } from "react";

export function useIdempotencyKey() {
  const keyRef = useRef<string | null>(null);

  return {
    get: () => {
      if (!keyRef.current) keyRef.current = crypto.randomUUID();
      return keyRef.current;
    },
    release: () => {
      keyRef.current = null;
    },
  };
}
