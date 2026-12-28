import type { Step } from '../engine/driver'
import type { Machine } from '../engine/machine'

export type Difficulty = 'beginner' | 'intermediate' | 'advanced'

/** Conditions on the resulting state of the virtual computer, or evidence of what was run. */
export type ObjectiveCheck =
  | { type: 'file_exists'; path: string }
  | { type: 'directory_exists'; path: string }
  /** Nothing (file or directory) exists at this path. */
  | { type: 'file_not_exists'; path: string }
  | { type: 'file_content_matches'; path: string; equals?: string; pattern?: string; not?: boolean }
  | { type: 'files_equal'; path: string; other: string }
  | { type: 'permissions_match'; path: string; mode: number }
  | { type: 'owner_matches'; path: string; owner?: string; group?: string }
  | { type: 'current_user_matches'; user: string }
  | { type: 'working_directory_matches'; path: string }
  /** A command ran (successfully unless `anyExit`). `options` accepts every spelling: -la, -a -l, --all. */
  | { type: 'command_executed'; command: string | string[]; options?: string[]; args?: string; user?: string; cwd?: string; anyExit?: boolean }
  /** `whole`: the pattern describes the complete output instead of any line of it. */
  | { type: 'output_matches'; pattern: string; command?: string; whole?: boolean }
  | { type: 'session_exited'; times?: number }
  | { type: 'user_exists'; user: string; home?: boolean; password?: boolean }
  | { type: 'group_member'; user: string; group: string }
  | { type: 'process_absent'; name: string }
  | { type: 'interface_up'; name: string }
  | { type: 'variable_set'; name: string; value: string }
  | { type: 'alias_defined'; name: string; pattern: string }
  | { type: 'home_smaller_than'; bytes: number }

export type Objective = ObjectiveCheck & {
  textFa: string
  /** Already true at the start and must still be true at the end ("the original stays intact"). */
  keep?: boolean
}
export type ObjectiveType = ObjectiveCheck['type']

/** Conceptual hint, syntax hint, complete example: always in this order. */
export type Hints = [string, string, string]

export interface FileSpec {
  text: string
  mode?: number
  owner?: string
  group?: string
}
/** What a starting computer has on top of the default one. */
export interface EnvironmentSpec {
  dirs?: (string | { path: string; mode?: number; owner?: string; group?: string })[]
  files?: Record<string, string | FileSpec>
  /** Working directory of the first session. */
  cwd?: string
  /** Runs before the student's session opens. */
  setup?: (m: Machine) => void
  /** Runs after it (nested sessions, processes). */
  after?: (m: Machine) => void
}

export interface Module {
  id: string
  number: number
  titleFa: string
  goalFa: string
}

export interface LessonTask {
  textFa: string
  objectives: Objective[]
  hints: Hints
  /** Shown once the task is done. */
  successFa: string
  /** A working solution; the test suite runs it. */
  solution: Step[]
}

export type VisualKind = 'filesystem' | 'hidden' | 'copy' | 'move' | 'permissions' | 'users' | 'pipeline' | 'redirect'

export interface Lesson {
  id: string
  moduleId: string
  titleFa: string
  objectiveFa: string
  /** core: textbook command; extra: supplementary. */
  kind: 'core' | 'extra'
  minutes: number
  /** Reference entries this lesson teaches. */
  commands: string[]
  /** Paragraphs; `code` and **bold** are allowed. */
  concept: string[]
  visual?: VisualKind
  syntax: { code: string; fa: string }[]
  examples: { cmd: string; fa: string }[]
  /** Commands played step by step in a separate computer. */
  demo: { run: Step; fa: string }[]
  tasks: LessonTask[]
  mistakes?: { wrong: string; fa: string }[]
  environment?: EnvironmentSpec
}

export interface ChallengeDefinition {
  id: string
  titleFa: string
  scenarioFa: string
  goalsFa: string[]
  difficulty: Difficulty
  moduleId: string
  initialEnvironmentId: string
  objectives: Objective[]
  hints: Hints
  explanationFa: string
  rewards: { xp: number }
  solutions: Step[][]
}
