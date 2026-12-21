/** The points of a level in the porteføljestyring model (PS-02): one per line, without empty lines or a leading «-». */
export const points = (text: string | null | undefined): string[] =>
  (text ?? '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-•*]\s+/, '').trim())
    .filter(Boolean)
