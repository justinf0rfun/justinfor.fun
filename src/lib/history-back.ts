export function createHistoryBackRequest() {
  let pending = false;

  return {
    request() {
      if (pending) return;
      pending = true;
      history.back();
    },
    reset() { pending = false; },
  };
}
