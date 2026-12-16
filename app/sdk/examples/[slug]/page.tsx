import { ExampleView, caseParams, type CaseRoute } from '../../../examples/example-view'

export const dynamicParams = false
export const generateStaticParams = caseParams

export default async function ExamplePage({ params }: CaseRoute) {
  return <ExampleView slug={(await params).slug} mode="sdk" />
}
