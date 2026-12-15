/// <reference lib="webworker" />

import { computeSourceCreasedNormals } from './SourceCreasedNormals'

interface CreasedNormalsRequest {
  id: number
  positions: Float32Array
  creaseAngle: number
}

self.onmessage = (event: MessageEvent<CreasedNormalsRequest>): void => {
  const { id, positions, creaseAngle } = event.data
  try {
    const output = computeSourceCreasedNormals(positions, creaseAngle)
    self.postMessage({ id, normals: output }, { transfer: [output.buffer] })
  } catch (error) {
    self.postMessage({
      id,
      error: error instanceof Error ? error.message : String(error)
    })
  }
}

export {}
