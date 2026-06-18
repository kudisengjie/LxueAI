export function appendImageFiles(
  current: File[],
  incoming: File[],
  limit: number,
) {
  const seen = new Set(
    current.map((file) => `${file.name}:${file.size}`),
  );
  const next = [...current];

  for (const file of incoming) {
    const key = `${file.name}:${file.size}`;

    if (
      !file.type.startsWith("image/") ||
      seen.has(key) ||
      next.length >= limit
    ) {
      continue;
    }

    next.push(file);
    seen.add(key);
  }

  return next;
}
