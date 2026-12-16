import type { CaseController, SourceCaseScenario } from 'cesium-geospatial/examples'
import * as demo01 from './01-point-of-view'
import * as demo02 from './02-east-north-up'
import * as demo03 from './03-osculating-sphere'
import * as demo04 from './04-lens-flare'
import * as demo05 from './05-gbuffer'
import * as demo06 from './06-atmosphere-minimal'
import * as demo07 from './07-lut-transmittance'
import * as demo08 from './08-lut-scattering'
import * as demo09 from './09-lut-irradiance'
import * as demo10 from './10-lut-single-mie'
import * as demo11 from './11-lut-higher-order'
import * as demo12 from './12-atmosphere-lighting'
import * as demo13 from './13-atmosphere-lighting-mask'
import * as demo14 from './14-atmosphere-origin-rebasing'
import * as demo15 from './15-atmosphere-vanilla'
import * as demo16 from './16-sky-basic'
import * as demo17 from './17-sky-environment-map'
import * as demo18 from './18-stars-basic'
import * as demo19 from './19-atmosphere-tiles-manhattan'
import * as demo20 from './20-atmosphere-tiles-fuji'
import * as demo21 from './21-clouds-minimal'
import * as demo22 from './22-cloud-local-weather'
import * as demo23 from './23-cloud-shape'
import * as demo24 from './24-cloud-shape-detail'
import * as demo25 from './25-cloud-turbulence'
import * as demo26 from './26-cloud-volumetric-shape'
import * as demo27 from './27-clouds-basic'
import * as demo28 from './28-clouds-custom-layers'
import * as demo29 from './29-clouds-origin-rebasing'
import * as demo30 from './30-clouds-vanilla'
import * as demo31 from './31-clouds-tiles-tokyo'
import * as demo32 from './32-clouds-tiles-fuji'
import * as demo33 from './33-clouds-tiles-london'

type Demo = {
  mount(container: HTMLDivElement, runtime?: Partial<SourceCaseScenario['runtime']>): CaseController
  actionLabel: string
  adjust(controller: CaseController): void
}

export const demos: Record<string, Demo> = {
  '01-point-of-view': demo01,
  '02-east-north-up': demo02,
  '03-osculating-sphere': demo03,
  '04-lens-flare': demo04,
  '05-gbuffer': demo05,
  '06-atmosphere-minimal': demo06,
  '07-lut-transmittance': demo07,
  '08-lut-scattering': demo08,
  '09-lut-irradiance': demo09,
  '10-lut-single-mie': demo10,
  '11-lut-higher-order': demo11,
  '12-atmosphere-lighting': demo12,
  '13-atmosphere-lighting-mask': demo13,
  '14-atmosphere-origin-rebasing': demo14,
  '15-atmosphere-vanilla': demo15,
  '16-sky-basic': demo16,
  '17-sky-environment-map': demo17,
  '18-stars-basic': demo18,
  '19-atmosphere-tiles-manhattan': demo19,
  '20-atmosphere-tiles-fuji': demo20,
  '21-clouds-minimal': demo21,
  '22-cloud-local-weather': demo22,
  '23-cloud-shape': demo23,
  '24-cloud-shape-detail': demo24,
  '25-cloud-turbulence': demo25,
  '26-cloud-volumetric-shape': demo26,
  '27-clouds-basic': demo27,
  '28-clouds-custom-layers': demo28,
  '29-clouds-origin-rebasing': demo29,
  '30-clouds-vanilla': demo30,
  '31-clouds-tiles-tokyo': demo31,
  '32-clouds-tiles-fuji': demo32,
  '33-clouds-tiles-london': demo33
}
