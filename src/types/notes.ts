export interface RepoBranchEntry {
  repository: string
  branch: string
}

export interface NotesForm {
  repositories: RepoBranchEntry[]
  migrations: string
  i18n: string
  merged_develop: boolean
  task_number: string
  for_qa: string
  for_dev: string
  for_sup: string
}

export interface NotesGenerateResponse {
  markdown: string
}
