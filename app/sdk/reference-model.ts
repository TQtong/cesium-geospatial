/** Columns retain the precise SDK names for deep links, search and drift tests. */
export type ReferenceRow = [
  name: string,
  typeOrParameters: string,
  defaultOrReturn: string,
  description: string,
  example?: string
]

export interface ReferenceSection {
  id: string
  title: string
  description: string
  rows: ReferenceRow[]
  kind?: 'methods' | 'fields' | 'values'
  code?: string
  note?: string
}
