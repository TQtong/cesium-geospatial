import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { QUALITY_PRESETS } from '../scenario'
import { caseTitle } from '../case-titles'
import { chineseLabel, originalLabel, PanelText } from './control-text'
import { localizeMessage } from './messages'
import { scenarioText } from './scenario-text'
import SourceCelestialControls from './SourceCelestialControls'
import SourceCloudControls from './SourceCloudControls'
import {
  createCaseController,
  type CaseController,
  type CaseControls,
  type CasePageProps
} from './createCaseController'

type Fields<T> = {
  [K in keyof CaseControls]: CaseControls[K] extends T ? K : never
}[keyof CaseControls]

const toneMappingModes = [
  { path: 'agx', label: 'AgX' },
  { path: 'reinhard', label: 'Reinhard' },
  { path: 'cineon', label: 'Cineon' },
  { path: 'aces-filmic', label: 'ACES Filmic' },
  { path: 'linear', label: 'Linear' }
] as const

/** React owns the host element. Its descendants belong exclusively to Cesium. */
export default function GeospatialCasePage(props: CasePageProps) {
  const { scenario, development } = props
  const host = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  const [controller, setController] = useState<CaseController | null>(null)

  // Inline host callbacks can change during ordinary React renders. Never
  // rebuild the WebGL scene solely because a callback identity changed.
  useLayoutEffect(() => {
    latest.current = props
  }, [props])
  useEffect(() => {
    if (!host.current) return
    const owner = createCaseController(host.current, {
      scenario,
      development,
      get gpuDiagnostics() {
        return latest.current.gpuDiagnostics
      },
      onSceneCreated: (viewer) => latest.current.onSceneCreated?.(viewer),
      onReady: (viewer) => latest.current.onReady?.(viewer)
    })
    setController(owner)
    return owner.destroy
  }, [scenario, development])

  return (
    <div className="geospatial-case" data-case-id={scenario.caseId}>
      <div className="cesium-host" ref={host} />
      {controller?.scenario === scenario && (
        <CasePanel key={scenario.caseId} controller={controller} options={props} />
      )}
    </div>
  )
}

function CasePanel({ controller, options }: { controller: CaseController; options: CasePageProps }) {
  const ui = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  const { scenario, flags, setControl } = controller
  const { locale } = options
  const t = locale === 'zh-CN' ? chineseLabel : originalLabel
  const title = (locale && caseTitle(scenario.caseId, locale)) || scenario.title
  const describe = (text: string) => locale ? scenarioText(text, locale) : text
  const message = (text: string) => locale ? localizeMessage(text, locale) : text
  const panelLabel = locale === 'en' ? 'Controls' : '参数面板'
  const { normalizedControls, sourceToneMappingControls } = flags
  const { diagnostics, cameraDiagnostics } = ui
  const ready = ui.state === 'ready'
  const panelId = useId()
  const [expanded, setExpanded] = useState(() => !window.matchMedia('(max-width: 700px)').matches)

  function range(
    key: Fields<number>,
    label: string,
    min: number,
    max: number,
    step: number | 'any',
    digits: number,
    unit = ''
  ) {
    return (
      <label>
        <span>
          {t(label)} {ui[key].toFixed(digits)}
          {unit}
        </span>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={ui[key]}
          aria-label={t(label)}
          onChange={(event) => setControl(key, event.currentTarget.valueAsNumber)}
        />
      </label>
    )
  }

  function toggle(key: Fields<boolean>, label: string, disabled = false) {
    return (
      <label className="toggle-control">
        <span>{t(label)}</span>
        <input
          type="checkbox"
          checked={ui[key]}
          disabled={disabled}
          onChange={(event) => setControl(key, event.currentTarget.checked)}
        />
      </label>
    )
  }

  function select<K extends Fields<string>>(
    key: K,
    label: string,
    choices: readonly (CaseControls[K] | { path: CaseControls[K]; label: string })[]
  ) {
    return (
      <label>
        <span>{t(label)}</span>
        <select
          value={ui[key]}
          disabled={choices.length === 0}
          onChange={(event) => setControl(key, event.currentTarget.value as CaseControls[K])}
        >
          {choices.map((choice) => {
            const { path, label } = typeof choice === 'string' ? { path: choice, label: choice } : choice
            return (
              <option key={path} value={path}>
                {key === 'colorGradingFilm' ? label : t(label)}
              </option>
            )
          })}
        </select>
      </label>
    )
  }

  return (
    <PanelText.Provider value={t}>
      {!ready && (
        <section
          className={`status-card status-${ui.state}`}
          role={ui.state === 'error' ? 'alert' : 'status'}
        >
          <h1>{title}</h1>
          <p>{message(ui.statusMessage)}</p>
          {ui.errorMessage && <pre>{message(ui.errorMessage)}</pre>}
        </section>
      )}
      {ready && (
        <button
          type="button"
          className="panel-toggle"
          aria-controls={panelId}
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? (locale === 'en' ? 'Hide controls' : '收起面板') : panelLabel}
        </button>
      )}
      {ui.controlsMounted && (
        <aside id={panelId} className="control-panel" hidden={!ready || !expanded} aria-label={panelLabel}>
          <h1>{title}</h1>
          <p className="description">{describe(scenario.description)}</p>
          {scenario.coreVisualization === 'point-of-view' && (
            <>
              {range('povLongitude', 'Longitude', -180, 180, 1, 1)}
              {range('povLatitude', 'Latitude', -90, 90, 1, 1)}
              {range('povDistance', 'Distance', 0, 1000, 1, 0, ' km')}
              {range('povHeading', 'Heading', -180, 180, 1, 1, '°')}
              {range('povPitch', 'Pitch', -90, 90, 1, 1, '°')}
              {range('povRoll', 'Roll', -180, 180, 1, 1, '°')}
              {toggle('povEnableControls', 'Enable controls')}
            </>
          )}
          {scenario.coreVisualization === 'osculating-sphere' && toggle('coreWireframe', 'Wireframe')}
          {scenario.controls.includes('enabled') && toggle('lensFlareEnabled', 'Enabled')}

          {flags.hasSourceLocationControl && (
            <details className="source-location-controls">
              <summary>{t('Location')}</summary>
              {range('locationLongitude', 'Longitude', -180, 180, 0.1, 1)}
              {range('locationLatitude', 'Latitude', -90, 90, 0.1, 1)}
              {range('locationHeight', 'Altitude', 0, flags.sourceLocationMaxHeight, 1, 0, ' m')}
            </details>
          )}
          {flags.hasToneMappingModeControl &&
            select('toneMappingMode', 'Tone mapping', toneMappingModes)}
          {flags.hasColorGradingControl && (
            <>
              {toggle('colorGradingEnabled', 'Color grading', ui.colorGradingFilms.length === 0)}
              {select('colorGradingFilm', 'Film', ui.colorGradingFilms)}
              {ui.colorGradingMessage && (
                <p className="runtime-warning" role="status">
                  {message(ui.colorGradingMessage)}
                </p>
              )}
            </>
          )}
          {flags.hasOrthographicControl && toggle('orthographic', 'Orthographic')}
          {flags.hasPovCopyControl && (
            <>
              <button type="button" onClick={controller.copySourcePointOfView}>
                {t('Copy POV')}
              </button>
              {ui.copyMessage && <p role="status">{message(ui.copyMessage)}</p>}
            </>
          )}
          {flags.hasAerialEnabledControl && toggle('aerialEnabled', 'Aerial perspective')}
          {flags.hasLightingModeControl &&
            select('lightingMode', 'Lighting mode', ['post-process', 'light-source'])}
          {flags.hasSunLightControl && toggle('atmosphereSunLight', 'Sun light')}
          {flags.hasSkyLightControl && toggle('atmosphereSkyLight', 'Sky light')}
          {flags.hasEnvironmentMapControl && toggle('environmentMapEnabled', 'Use environment map')}
          {normalizedControls.includes('correctaltitude') &&
            toggle('correctAltitude', 'Correct altitude')}
          {normalizedControls.includes('correctgeometricerror') &&
            toggle('correctGeometricError', 'Correct geometric error')}
          {normalizedControls.includes('transmittance') &&
            toggle('atmosphereTransmittance', 'Transmittance')}
          {normalizedControls.includes('inscatter') && toggle('atmosphereInscatter', 'Inscatter')}
          {normalizedControls.includes('normals') && toggle('atmosphereNormals', 'Aerial normals')}
          {normalizedControls.includes('albedoscale') &&
            range('albedoScale', 'Albedo scale', 0.1, 1, 0.05, 2)}
          {flags.hasLensFlareControl && toggle('lensFlareEnabled', 'Lens flare')}
          {normalizedControls.includes('normal') && toggle('normalOutput', 'Normal output')}
          {normalizedControls.includes('depth') &&
            scenario.coreVisualization !== 'gbuffer-story' &&
            toggle('depthOutput', 'Depth output')}

          {scenario.coreVisualization === 'gbuffer-story' && (
            <>
              {select('gbufferOutput', 'Output', ['render', 'normal', 'pbr'])}
              {select('gbufferMaterial', 'Material', [
                'basic',
                'lambert',
                'phong',
                'standard',
                'physical'
              ])}
              {toggle('gbufferDepth', 'Depth')}
            </>
          )}
          {scenario.caseId === '26-cloud-volumetric-shape' && (
            <>
              {select('volumeTarget', 'Target', ['shape', 'shapeDetail'])}
              {range('volumeThreshold', 'Threshold', 0, 1, 0.01, 2)}
              {range('volumeOpacity', 'Opacity', 0, 1, 0.01, 2)}
              {range('volumeRange', 'Range', 0, 1, 0.01, 2)}
              {range('volumeSteps', 'Steps', 0, 200, 1, 0)}
              {range('volumeScale', 'Scale', 0.1, 5, 0.1, 1)}
            </>
          )}

          {flags.hasSourceCloudControls && (
            <SourceCloudControls
              key={`cloud-${ui.sourceControlRevision}`}
              initial={scenario.runtime.clouds}
              initialQuality={scenario.runtime.qualityPreset}
              showBoxControl={scenario.caseId === '27-clouds-basic'}
              onParameters={controller.applyCloudParameters}
              onLayers={controller.applyCloudLayers}
              onQuality={controller.applySourceCloudQuality}
              onShowBox={controller.applyCloudDebugBox}
            />
          )}
          {flags.hasDateControls && (
            <SourceCelestialControls
              key={`celestial-${ui.sourceControlRevision}`}
              utc={scenario.utc}
              scene={ready ? controller.getScene() : undefined}
              longitude={
                scenario.camera.kind === 'geodetic' && flags.dateUsesLongitude
                  ? flags.hasSourceLocationControl
                    ? ui.locationLongitude
                    : scenario.camera.longitude
                  : undefined
              }
              onChange={controller.applyCelestialDate}
            />
          )}

          {flags.hasLutControls && (
            <>
              {select('lutSource', 'Source', ['generator', 'binary', 'exr'])}
              {toggle('lutPreviewExr', 'Preview EXR round-trip')}
              <div className="actions">
                <button
                  type="button"
                  disabled={ui.lutExporting}
                  onClick={() => controller.saveLut('exr')}
                >
                  {t('Save EXR')}
                </button>
                <button
                  type="button"
                  disabled={ui.lutExporting}
                  onClick={() => controller.saveLut('binary')}
                >
                  {t('Save Binary')}
                </button>
              </div>
              {toggle('lutGammaCorrect', 'Gamma correct')}
              {range('lutZoom', 'Zoom', 0.5, 10, 0.1, 1)}
              {range('lutValueScaleLog10', 'Value scale log10', -5, 5, 0.05, 2)}
            </>
          )}
          {flags.hasProceduralCloudControls && (
            <>
              {toggle('proceduralGammaCorrect', 'Gamma correct')}
              <div className="actions">
                <button
                  type="button"
                  disabled={ui.proceduralExporting}
                  onClick={controller.saveProceduralCloud}
                >
                  {t('Save')}
                </button>
              </div>
              {ui.proceduralExportError && (
                <p role="alert" className="runtime-warning">
                  {message(ui.proceduralExportError)}
                </p>
              )}
            </>
          )}
          {flags.showDebugControl && select('debugView', 'Debug view', controller.debugViews())}
          {diagnostics?.debugViewWarning && (
            <p role="status" className="runtime-warning">
              {message(diagnostics.debugViewWarning)}
            </p>
          )}
          {flags.showQualityControl && select('quality', 'Quality', QUALITY_PRESETS)}
          {flags.showExposureControl &&
            range(
              'exposure',
              'Exposure',
              sourceToneMappingControls.exposureMin,
              sourceToneMappingControls.exposureMax,
              'any',
              1
            )}
          {scenario.controls.includes('showMask') && toggle('showLightingMask', 'Show lighting mask')}
          {scenario.controls.includes('invertMask') &&
            toggle('invertLightingMask', 'Invert lighting mask')}
          {scenario.controls.includes('disableMask') &&
            toggle('disableLightingMask', 'Disable lighting mask')}

          <div className="actions">
            {scenario.useEnvironmentRuntime !== false && scenario.caseId !== '04-lens-flare' && (
              <button type="button" onClick={controller.resetHistory}>
                {t('Reset history')}
              </button>
            )}
            <button type="button" onClick={controller.restoreSource}>
              {t('Source defaults')}
            </button>
          </div>
          {ui.actionError && (
            <p role="alert" className="runtime-warning">
              {message(ui.actionError)}
            </p>
          )}

          <details>
            <summary>{t('Pass graph')}</summary>
            <p aria-label={t('Camera diagnostics')}>
              {t('Camera height')} {cameraDiagnostics.height.toFixed(0)} m · {t('clip')} {cameraDiagnostics.near} /{' '}
              {cameraDiagnostics.far} m
            </p>
            <ol>
              {scenario.passes.map((pass) => (
                <li key={pass}>{describe(pass)}</li>
              ))}
            </ol>
            {diagnostics && diagnostics.passNames.length > 0 && (
              <details>
                <summary>{t('GPU passes')} ({diagnostics.passNames.length})</summary>
                <ol aria-label={t('GPU passes')}>
                  {diagnostics.passNames.map((pass) => (
                    <li key={pass}>{pass}</li>
                  ))}
                </ol>
              </details>
            )}
            {scenario.caseId === '13-atmosphere-lighting-mask' &&
              select('debugView', 'Shadow map debug', ['final', 'source-directional-shadow'])}
            {Object.entries(diagnostics?.multisampling ?? {}).map(
              ([name, sampling]) =>
                sampling && (
                  <p key={name}>
                    {name} MSAA · {t('requested')} {sampling.requested} · {t('GPU color/depth')} {sampling.color}/
                    {sampling.depth} · {t('resolves')} {sampling.resolves}
                  </p>
                )
            )}
          </details>
          <details>
            <summary>{t('Source assertions')}</summary>
            <ul>
              {scenario.assertions.map((assertion) => (
                <li key={assertion}>{describe(assertion)}</li>
              ))}
            </ul>
          </details>
          {options.gpuDiagnostics && (
            <details>
              <summary>{t('GPU readback diagnostics')}</summary>
              <button
                type="button"
                disabled={!ready || ui.gpuReadbackPending}
                onClick={controller.queueGpuReadback}
              >
                {options.gpuDiagnosticsLabel ?? t('Read Stars HDR')}
              </button>
              <pre aria-label={t('GPU readback result')}>{message(ui.gpuReadbackResult)}</pre>
            </details>
          )}
          <footer>
            {t('commit')} <code>{scenario.sourceCommit.slice(0, 12)}</code>
            <br />
            {scenario.useEnvironmentRuntime === false ? (
              t('Core scene · no temporal history')
            ) : (
              <>
                {t('frame')} {diagnostics?.frameNumber ?? 0} ·{' '}
                {scenario.caseId === '04-lens-flare'
                  ? t('no temporal history')
                  : t(diagnostics?.historyValid ? 'history valid' : 'history reset')}
              </>
            )}
            {flags.hasLutControls && (
              <>
                <br />
                {t('source')} {t(diagnostics?.lutSource ?? ui.lutSource)}
              </>
            )}
            {diagnostics && diagnostics.unsupportedCommands.length > 0 && (
              <>
                <br />
                <span className="runtime-warning">{diagnostics.unsupportedCommands.map(message).join(' · ')}</span>
              </>
            )}
            {diagnostics && Object.keys(diagnostics.lutValidation).length > 0 && (
              <>
                <br />
                {t('LUT GPU baseline verified')}
              </>
            )}
          </footer>
        </aside>
      )}
    </PanelText.Provider>
  )
}
