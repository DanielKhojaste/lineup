/**
 * Writes to the same file one at a time. Two at once shared the temporary
 * file, and the second rename found it gone ("cannot find the file
 * specified"), e.g. while dragging through a colour picker. A write that's
 * still waiting when a newer one for the same file arrives is skipped: each
 * write is the whole file, so only the newest matters.
 */
export function serialWrites<T>(write: (path: string, data: T) => Promise<void>) {
	const queues = new Map<string, { last: Promise<void>; latest: number }>();
	return (path: string, data: T): Promise<void> => {
		const queue = queues.get(path) ?? { last: Promise.resolve(), latest: 0 };
		const turn = ++queue.latest;
		const run = queue.last
			.catch(() => {})
			.then(() => (turn === queue.latest ? write(path, data) : undefined));
		queue.last = run;
		queues.set(path, queue);
		return run;
	};
}
