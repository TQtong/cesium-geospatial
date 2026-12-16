import { Footer } from './chrome'
import { Hero, Gallery, HomeHeader } from './gallery'
export default function Home() {
  return (
    <>
      <HomeHeader />
      <main>
        <Hero />
        <Gallery />
      </main>
      <Footer />
    </>
  )
}
