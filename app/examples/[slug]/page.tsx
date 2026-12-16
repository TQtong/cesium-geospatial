import { ExampleView, caseParams, caseMetadata, type CaseRoute } from '../example-view'

export const dynamicParams = false
export const generateStaticParams = caseParams

export async function generateMetadata({ params }: CaseRoute) {
  return caseMetadata((await params).slug, 'source')
}

export default async function ExamplePage({ params }: CaseRoute) {
  return <ExampleView slug={(await params).slug} mode="source" />
}
