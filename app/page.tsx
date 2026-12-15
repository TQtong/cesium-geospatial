import { Footer, Header } from './chrome'
import { Hero, Gallery } from './gallery'
export default function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Gallery />
      </main>
      <Footer />
    </>
  )
}
