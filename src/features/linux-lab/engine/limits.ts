/** Hard limits that keep a runaway command from freezing the browser or filling its storage. */
export const LIMITS = {
  lineLength: 4000,
  nameLength: 255,
  pathLength: 4096,
  treeDepth: 40,
  nodes: 4000,
  fileBytes: 256 * 1024,
  totalBytes: 2 * 1024 * 1024,
  /** Characters one command may write before it is stopped. */
  outputChars: 200_000,
  /** Commands one typed line (including scripts and substitutions it starts) may run. */
  commandsPerLine: 400,
  scriptDepth: 8,
  symlinkDepth: 10,
  wordsPerCommand: 4000,
  history: 500,
  log: 400,
  loggedOutput: 4000,
  sessions: 12,
  processes: 60,
  patternLength: 200,
} as const
