import * as React from 'react'
import type { Scene } from 'cesium'
import { PanelText } from './control-text'

import {
  getSourceLocalDate,
  SourceLocalDateControls,
  type SourceLocalDateValues
} from '../source-port/SourceLocalDateControls'

interface CelestialControlProps {
  utc: string
  longitude?: number
  localTimezoneOffset?: number
  scene?: Scene
  onChange: (date: Date) => void
}

function localValues(utc: string, longitude?: number, zone?: number): SourceLocalDateValues {
  const date = new Date(utc)
  const epoch = getSourceLocalDate(date.getUTCFullYear(), longitude, 0, 0, zone)
  const hours = (date.getTime() - epoch) / 3_600_000
  return {
    dayOfYear: Math.floor(hours / 24),
    timeOfDay: ((hours % 24) + 24) % 24,
    speed: 0.05,
    animated: false
  }
}

const fields = [
  { key: 'dayOfYear', label: 'Day of year', min: 1, max: 365, step: 1, digits: 0 },
  { key: 'timeOfDay', label: 'Time of day', min: 0, max: 24, step: 0.1, digits: 1 },
  { key: 'speed', label: 'Speed', min: -0.5, max: 0.5, step: 0.01, digits: 2 }
] as const

/** Preserve the two Motion springs across Scene recovery, without retaining the old Scene. */
function SourceCelestialControls({
  utc,
  longitude,
  localTimezoneOffset,
  scene,
  onChange
}: CelestialControlProps) {
  const t = React.useContext(PanelText)
  const [values, setValues] = React.useState(() => localValues(utc, longitude, localTimezoneOffset))
  const controls = React.useRef<SourceLocalDateControls | null>(null)
  const publish = React.useRef(onChange)
  const previousLongitude = React.useRef(longitude)
  const year = new Date(utc).getUTCFullYear()

  React.useLayoutEffect(() => {
    publish.current = onChange
  }, [onChange])

  // A source reset remounts this panel. Editing the time or longitude should
  // instead retarget the existing springs and keep their interpolation.
  const initial = React.useRef(values)
  React.useLayoutEffect(() => {
    const owner = new SourceLocalDateControls(
      year,
      previousLongitude.current,
      initial.current,
      (date) => publish.current(date),
      localTimezoneOffset
    )
    controls.current = owner
    return () => {
      controls.current = null
      owner.destroy()
    }
  }, [year, localTimezoneOffset])

  React.useLayoutEffect(() => {
    if (longitude === previousLongitude.current) return
    previousLongitude.current = longitude
    controls.current?.setLongitude(longitude)
  }, [longitude])

  React.useLayoutEffect(() => {
    controls.current?.setScene(scene)
  }, [scene, year, localTimezoneOffset])

  function update(patch: Partial<SourceLocalDateValues>) {
    const next = { ...values, ...patch }
    setValues(next)
    controls.current?.setControls(next)
  }

  function toggleAnimation() {
    if (values.animated) {
      update({ animated: false, timeOfDay: controls.current?.getTimeOfDay() ?? values.timeOfDay })
    } else {
      update({ animated: true })
    }
  }

  return (
    <details className="source-celestial-controls">
      <summary>{t('Local date')}</summary>
      {fields.map(({ key, label, min, max, step, digits }) => (
        <label key={key}>
          <span>
            {t(label)} {values[key].toFixed(digits)}
          </span>
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={values[key]}
            onChange={(event) => update({ [key]: event.currentTarget.valueAsNumber })}
          />
        </label>
      ))}
      <button type="button" onClick={toggleAnimation}>
        {t(values.animated ? 'Stop' : 'Animate')}
      </button>
    </details>
  )
}

export default React.memo(SourceCelestialControls)
