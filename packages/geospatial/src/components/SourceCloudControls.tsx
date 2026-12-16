import * as React from 'react'
import { PanelText } from './control-text'
import {
  resolveCloudParameters,
  type CloudLayerParameters,
  type CloudParameters,
  type GeospatialEnvironmentOptions,
  type QualityPreset
} from '../runtime/types'
import { sourceCloudQualityParameters } from '../source-port/SourceCloudQualityPresets'

type ParametersPatch = Partial<Omit<CloudParameters, 'layers'>>

interface CloudControlProps {
  initial?: GeospatialEnvironmentOptions['clouds']
  initialQuality?: QualityPreset
  showBoxControl?: boolean
  onParameters: (patch: ParametersPatch) => void
  onLayers: (layers: Partial<CloudLayerParameters>[]) => void
  onQuality: (preset: QualityPreset) => void
  onShowBox: (show: boolean) => void
}

type NumericKey<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T]
type ToggleKey = {
  [K in keyof CloudParameters]: CloudParameters[K] extends boolean ? K : never
}[keyof CloudParameters]
type VectorKey = 'localWeatherOffset' | 'shapeOffset' | 'shapeDetailOffset'

interface RangeControl<K> {
  key: K
  label: string
  min: number
  max: number
  step: number | 'any'
  logarithmic?: boolean
  kind?: 'number'
}

interface ToggleControl {
  key: ToggleKey
  label: string
  kind: 'boolean'
}

type ScalarControl = RangeControl<NumericKey<CloudParameters>> | ToggleControl

// Adapted from storybook/src/clouds/helpers/useCloudsControls.ts at b012ad06 (MIT).
const scalarGroups: Array<{ title: string; controls: ScalarControl[] }> = [
  {
    title: 'Rendering',
    controls: [
      { key: 'resolutionScale', label: 'Resolution scale', min: 0.5, max: 1, step: 0.25 },
      { key: 'temporalUpscale', label: 'Temporal upscale', kind: 'boolean' },
      { key: 'lightShafts', label: 'Light shafts', kind: 'boolean' },
      { key: 'shapeDetail', label: 'Shape detail', kind: 'boolean' },
      { key: 'turbulence', label: 'Turbulence', kind: 'boolean' },
      { key: 'haze', label: 'Haze', kind: 'boolean' }
    ]
  },
  {
    title: 'Scattering',
    controls: [
      { key: 'scatteringCoefficient', label: 'Scattering coefficient', min: 0, max: 5, step: 0.01 },
      { key: 'absorptionCoefficient', label: 'Absorption coefficient', min: 0, max: 5, step: 0.01 },
      { key: 'scatterAnisotropy1', label: 'Scatter anisotropy 1', min: 0, max: 1, step: 0.01 },
      { key: 'scatterAnisotropy2', label: 'Scatter anisotropy 2', min: -1, max: 0, step: 0.01 },
      { key: 'scatterAnisotropyMix', label: 'Scatter anisotropy mix', min: 0, max: 1, step: 0.01 },
      { key: 'skyLightScale', label: 'Sky light scale', min: 0, max: 5, step: 0.01 },
      { key: 'groundBounceScale', label: 'Ground bounce scale', min: 0, max: 10, step: 0.01 },
      { key: 'powderScale', label: 'Powder scale', min: 0, max: 1, step: 0.01 },
      { key: 'powderExponent', label: 'Powder exponent', min: 1, max: 1000, step: 1 }
    ]
  },
  {
    title: 'Advanced clouds',
    controls: [
      { key: 'multiScatteringOctaves', label: 'Multi scattering octaves', min: 1, max: 12, step: 1 },
      { key: 'accurateSunSkyLight', label: 'Accurate sun/sky light', kind: 'boolean' },
      { key: 'accuratePhaseFunction', label: 'Accurate phase function', kind: 'boolean' },
      { key: 'maxIterationCount', label: 'Max iteration count', min: 10, max: 1000, step: 1 },
      { key: 'minStepSize', label: 'Min step size', min: 10, max: 200, step: 1 },
      { key: 'maxStepSize', label: 'Max step size', min: 200, max: 2000, step: 1 },
      { key: 'maxRayDistance', label: 'Max ray distance', min: 1e4, max: 1e6, step: 1000 },
      { key: 'perspectiveStepScale', label: 'Perspective step scale', min: 1, max: 1.1, step: 0.001 },
      { key: 'minDensity', label: 'Min density', min: -7, max: -1, step: 'any', logarithmic: true },
      {
        key: 'minExtinction',
        label: 'Min extinction',
        min: -7,
        max: -1,
        step: 'any',
        logarithmic: true
      },
      {
        key: 'minTransmittance',
        label: 'Min transmittance',
        min: -7,
        max: -1,
        step: 'any',
        logarithmic: true
      },
      { key: 'maxIterationCountToSun', label: 'Iterations to sun', min: 0, max: 10, step: 1 },
      { key: 'maxIterationCountToGround', label: 'Iterations to ground', min: 0, max: 10, step: 1 },
      {
        key: 'maxShadowLengthIterationCount',
        label: 'Shadow length iterations',
        min: 10,
        max: 1000,
        step: 1
      },
      { key: 'minShadowLengthStepSize', label: 'Shadow length step', min: 50, max: 200, step: 1 },
      {
        key: 'maxShadowLengthRayDistance',
        label: 'Shadow length distance',
        min: 1e4,
        max: 1e6,
        step: 1000
      },
      {
        key: 'hazeDensityScale',
        label: 'Haze density scale',
        min: -6,
        max: -3,
        step: 'any',
        logarithmic: true
      },
      { key: 'hazeExponent', label: 'Haze exponent', min: -3, max: -1, step: 'any', logarithmic: true },
      { key: 'hazeScatteringCoefficient', label: 'Haze scattering', min: 0, max: 5, step: 0.01 },
      { key: 'hazeAbsorptionCoefficient', label: 'Haze absorption', min: 0, max: 5, step: 0.01 }
    ]
  },
  {
    title: 'Advanced shadow',
    controls: [
      { key: 'shadowTemporalPass', label: 'Temporal pass', kind: 'boolean' },
      { key: 'shadowTemporalJitter', label: 'Temporal jitter', kind: 'boolean' },
      { key: 'shadowMaxIterationCount', label: 'Max iteration count', min: 10, max: 100, step: 1 },
      { key: 'shadowMinStepSize', label: 'Min step size', min: 10, max: 200, step: 1 },
      { key: 'shadowMaxStepSize', label: 'Max step size', min: 200, max: 2000, step: 1 },
      {
        key: 'shadowMinDensity',
        label: 'Min density',
        min: -7,
        max: -1,
        step: 'any',
        logarithmic: true
      },
      {
        key: 'shadowMinExtinction',
        label: 'Min extinction',
        min: -7,
        max: -1,
        step: 'any',
        logarithmic: true
      },
      {
        key: 'shadowMinTransmittance',
        label: 'Min transmittance',
        min: -7,
        max: -1,
        step: 'any',
        logarithmic: true
      },
      {
        key: 'shadowOpticalDepthTailScale',
        label: 'Optical depth tail scale',
        min: 0,
        max: 4,
        step: 0.01
      }
    ]
  }
]

const weatherScalars: RangeControl<NumericKey<CloudParameters>>[] = [
  { key: 'localWeatherRepeat', label: 'Local weather repeat', min: 1, max: 200, step: 1 },
  { key: 'shapeRepeat', label: 'Shape repeat', min: 1e-4, max: 1e-3, step: 1e-4 },
  { key: 'shapeDetailRepeat', label: 'Shape detail repeat', min: 1e-3, max: 1e-2, step: 1e-3 },
  { key: 'turbulenceRepeat', label: 'Turbulence repeat', min: 1, max: 50, step: 1 },
  { key: 'turbulenceDisplacement', label: 'Turbulence displacement', min: 1, max: 1000, step: 1 }
]
const vectorControls: Array<RangeControl<VectorKey>> = [
  { key: 'localWeatherOffset', label: 'Local weather offset', min: 0, max: 1, step: 0.01 },
  { key: 'shapeOffset', label: 'Shape offset', min: 0, max: 1, step: 0.01 },
  { key: 'shapeDetailOffset', label: 'Shape detail offset', min: 0, max: 1, step: 0.01 }
]
const layerScalars: Array<RangeControl<NumericKey<CloudLayerParameters>>> = [
  { key: 'altitude', label: 'Altitude', min: 0, max: 10000, step: 1 },
  { key: 'height', label: 'Height', min: 0, max: 4000, step: 1 },
  { key: 'densityScale', label: 'Density scale', min: 0, max: 1, step: 0.001 },
  { key: 'shapeAmount', label: 'Shape amount', min: 0, max: 1, step: 0.01 },
  { key: 'shapeDetailAmount', label: 'Shape detail amount', min: 0, max: 1, step: 0.01 },
  { key: 'weatherExponent', label: 'Weather exponent', min: 0, max: 3, step: 0.01 },
  { key: 'shapeAlteringBias', label: 'Shape altering bias', min: 0, max: 1, step: 0.01 },
  { key: 'coverageFilterWidth', label: 'Coverage filter width', min: 0, max: 1, step: 0.01 }
]
const densityScalars: Array<RangeControl<keyof CloudLayerParameters['densityProfile']>> = [
  { key: 'expTerm', label: 'Exp term', min: 0, max: 1, step: 0.01 },
  { key: 'exponent', label: 'Exponent', min: -10, max: 10, step: 0.001 },
  { key: 'linearTerm', label: 'Linear term', min: -2, max: 2, step: 0.01 },
  { key: 'constantTerm', label: 'Constant term', min: -2, max: 2, step: 0.01 }
]
const debugControls: ToggleControl[] = [
  { key: 'debugShowSampleCount', label: 'Show sample count', kind: 'boolean' },
  { key: 'debugMarchIntervals', label: 'March intervals', kind: 'boolean' },
  { key: 'debugShowFrontDepth', label: 'Show front depth', kind: 'boolean' },
  { key: 'debugShowShadowMap', label: 'Show shadow map', kind: 'boolean' },
  { key: 'debugShowCascades', label: 'Show cascades', kind: 'boolean' },
  { key: 'debugShowUv', label: 'Show UV', kind: 'boolean' },
  { key: 'debugShowShadowLength', label: 'Show shadow length', kind: 'boolean' },
  { key: 'debugShowVelocity', label: 'Show velocity', kind: 'boolean' }
]

function formatNumber(value: number): string {
  return Math.abs(value) < 0.001 && value !== 0
    ? value.toExponential(1)
    : Number(value.toFixed(3)).toString()
}
type FieldProps<T> = {
  label: string
  value: T
  onChange: (value: T) => void
}

function Toggle({ label, value, onChange }: FieldProps<boolean>) {
  const t = React.useContext(PanelText)
  return (
    <label className="toggle">
      <span>{t(label)}</span>
      <input
        type="checkbox"
        checked={value}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
    </label>
  )
}

function Select<T extends string | number>({
  label,
  value,
  options,
  onChange
}: FieldProps<T> & {
  options: readonly T[]
}) {
  const t = React.useContext(PanelText)
  return (
    <label>
      <span>{t(label)}</span>
      <select
        value={value}
        onChange={(event) => {
          const option = options[event.currentTarget.selectedIndex]
          if (option !== undefined) onChange(option)
        }}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {typeof option === 'string' ? t(option) : option}
          </option>
        ))}
      </select>
    </label>
  )
}

type NumericFieldProps = FieldProps<number> & {
  min: number
  max: number
  step: number | 'any'
  logarithmic?: boolean
  digits?: number
}

function Range({ label, min, max, step, value, onChange, logarithmic, digits }: NumericFieldProps) {
  const t = React.useContext(PanelText)
  const display = logarithmic ? Math.log10(value) : value
  return (
    <label>
      <span>
        {t(label)}
        {logarithmic && ' (log10)'} {digits == null ? formatNumber(display) : display.toFixed(digits)}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={display}
        onChange={(event) => {
          const number = event.currentTarget.valueAsNumber
          if (Number.isFinite(number)) onChange(logarithmic ? 10 ** number : number)
        }}
      />
      {logarithmic && <small>{t('Physical value')} {formatNumber(value)}</small>}
    </label>
  )
}

// Keep the draft separate from the uniform. An empty field while editing a
// negative exponent must never publish an empty string or NaN to the shader.
function NumericInput({ label, min, max, step, value, onChange }: NumericFieldProps) {
  const t = React.useContext(PanelText)
  const [draft, setDraft] = React.useState<string>()
  return (
    <label>
      <span>{t(label)}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={draft ?? value}
        onChange={(event) => {
          const input = event.currentTarget
          setDraft(input.value)
          const number = input.valueAsNumber
          if (Number.isFinite(number)) onChange(Math.min(max, Math.max(min, number)))
        }}
        onBlur={() => setDraft(undefined)}
      />
    </label>
  )
}

function SourceCloudControls({
  initial,
  initialQuality = 'high',
  showBoxControl,
  onParameters,
  onLayers,
  onQuality,
  onShowBox
}: CloudControlProps) {
  const t = React.useContext(PanelText)
  const [quality, setQuality] = React.useState(initialQuality)
  const [cloud, setCloud] = React.useState(() =>
    resolveCloudParameters({
      ...sourceCloudQualityParameters(initialQuality),
      ...initial
    })
  )
  const [showBox, setShowBox] = React.useState(false)
  const animated = cloud.localWeatherVelocity.some((component) => component !== 0)

  // Send only the edited property. Replaying an unrelated absolute offset
  // would overwrite the distance already travelled by the animated weather.
  function update<K extends keyof ParametersPatch>(key: K, value: CloudParameters[K]) {
    if (cloud[key] === value) return
    setCloud({ ...cloud, [key]: value })
    onParameters({ [key]: Array.isArray(value) ? [...value] : value })
  }

  function changeQuality(preset: QualityPreset) {
    setQuality(preset)
    setCloud({ ...cloud, ...sourceCloudQualityParameters(preset) })
    onQuality(preset)
  }

  function changeOffset(key: VectorKey, index: number, value: number) {
    if (cloud[key][index] === value) return
    const next = [...cloud[key]] as CloudParameters[VectorKey]
    next[index] = value
    update(key, next)
  }

  function changeLayer(index: number, patch: Partial<CloudLayerParameters>) {
    const layers = cloud.layers.map((layer, i) => (i === index ? { ...layer, ...patch } : layer))
    setCloud({ ...cloud, layers })
    onLayers(layers.map((layer) => ({ ...layer, densityProfile: { ...layer.densityProfile } })))
  }

  function scalar(control: ScalarControl) {
    if (control.kind === 'boolean') {
      return (
        <Toggle
          key={control.key}
          label={control.label}
          value={cloud[control.key]}
          onChange={(value) => update(control.key, value)}
        />
      )
    }
    const { key, ...range } = control
    return <Range key={key} {...range} value={cloud[key]} onChange={(value) => update(key, value)} />
  }

  return (
    <section className="source-cloud-controls">
      <details open>
        <summary>{t('Clouds')}</summary>
        <Toggle label="Enabled" value={cloud.enabled} onChange={(value) => update('enabled', value)} />
        <Range
          label="Coverage"
          min={0}
          max={1}
          step={0.01}
          digits={2}
          value={cloud.coverage}
          onChange={(value) => update('coverage', value)}
        />
        <Toggle
          label="Animate"
          value={animated}
          onChange={(value) => update('localWeatherVelocity', value ? [0.001, 0] : [0, 0])}
        />
        <Select<QualityPreset>
          label="Quality preset"
          value={quality}
          options={['low', 'medium', 'high', 'ultra']}
          onChange={changeQuality}
        />
      </details>

      {scalarGroups.map((group) => (
        <details key={group.title}>
          <summary>{t(group.title)}</summary>
          {group.controls.map(scalar)}
        </details>
      ))}

      <details>
        <summary>{t('Weather and shape')}</summary>
        {weatherScalars.map(scalar)}
        {vectorControls.map(({ key, label, ...bounds }) => (
          <fieldset key={key}>
            <legend>{t(label)}</legend>
            {cloud[key].map((value, index) => (
              <NumericInput
                key={index}
                {...bounds}
                label={'XYZ'.charAt(index)}
                value={value}
                onChange={(component) => changeOffset(key, index, component)}
              />
            ))}
          </fieldset>
        ))}
      </details>

      <details>
        <summary>{t('Cascaded shadow maps')}</summary>
        <Select
          label="Cascade count"
          value={cloud.shadowCascadeCount}
          options={[1, 2, 3, 4]}
          onChange={(value) => update('shadowCascadeCount', value)}
        />
        <Select
          label="Map size"
          value={cloud.shadowMapSize}
          options={[256, 512, 1024]}
          onChange={(value) => update('shadowMapSize', value)}
        />
        <Select<CloudParameters['shadowSplitMode']>
          label="Split mode"
          value={cloud.shadowSplitMode}
          options={['practical', 'uniform', 'logarithmic']}
          onChange={(value) => update('shadowSplitMode', value)}
        />
        <Range
          label="Split lambda"
          value={cloud.shadowSplitLambda}
          min={0}
          max={1}
          step={0.01}
          digits={2}
          onChange={(value) => update('shadowSplitLambda', value)}
        />
      </details>

      <details>
        <summary>{t('Cloud layers')}</summary>
        {cloud.layers.map((layer, index) => (
          <details key={index}>
            <summary>{t('Layer')} {index}</summary>
            <Select<CloudLayerParameters['channel']>
              label="Channel"
              value={layer.channel}
              options={['r', 'g', 'b', 'a']}
              onChange={(channel) => changeLayer(index, { channel })}
            />
            {layerScalars.map(({ key, ...range }) => (
              <Range
                key={key}
                {...range}
                value={layer[key]}
                onChange={(value) => changeLayer(index, { [key]: value })}
              />
            ))}
            <Toggle
              label="Shadow"
              value={layer.shadow}
              onChange={(shadow) => changeLayer(index, { shadow })}
            />
            <fieldset>
              <legend>{t('Density profile')}</legend>
              {densityScalars.map(({ key, ...field }) => (
                <NumericInput
                  key={key}
                  {...field}
                  value={layer.densityProfile[key]}
                  onChange={(value) =>
                    changeLayer(index, {
                      densityProfile: { ...layer.densityProfile, [key]: value }
                    })
                  }
                />
              ))}
            </fieldset>
          </details>
        ))}
      </details>

      <details>
        <summary>{t('Debug')}</summary>
        {showBoxControl && (
          <Toggle
            label="Show box"
            value={showBox}
            onChange={(value) => {
              setShowBox(value)
              onShowBox(value)
            }}
          />
        )}
        {debugControls.map(scalar)}
      </details>
    </section>
  )
}

export default React.memo(SourceCloudControls)
