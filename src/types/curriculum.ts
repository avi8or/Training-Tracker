export interface CurriculumSection {
  label: string
  blockIds: string[]
}

export interface Curriculum {
  id: string
  name: string
  sections: CurriculumSection[]
}
