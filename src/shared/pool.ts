/**
 * Run work with a few requests in flight at once, not all of them: a page of
 * members read one by one must not open as many connections as it has rows.
 *
 * @module twake-directory-manager/shared/pool
 */

/**
 * Run `task` over `items`, at most `limit` at a time, keeping the order of
 * the answers. A task that throws rejects the whole at once, but the other
 * workers keep taking items until none is left: callers catch, and ignore
 * what a failed run leaves behind.
 *
 * @param items what to run over
 * @param limit tasks in flight at once
 * @param task the work on one item
 * @returns the answers, in the items' order
 */
export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<R>
): Promise<R[]> {
  const answers: R[] = new Array<R>(items.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const index = next++;
      answers[index] = await task(items[index]);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(Math.max(1, limit), items.length) }, worker)
  );
  return answers;
}
