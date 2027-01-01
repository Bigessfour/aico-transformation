/** Client-side pacing when API returns full plan (Lambda does not stream over API Gateway yet). */
export async function streamTextToWriter(
  text: string,
  append: (delta: string) => void,
  chunkSize = 24,
  delayMs = 12,
): Promise<void> {
  for (let i = 0; i < text.length; i += chunkSize) {
    append(text.slice(i, i + chunkSize));
    await new Promise((r) => setTimeout(r, delayMs));
  }
}