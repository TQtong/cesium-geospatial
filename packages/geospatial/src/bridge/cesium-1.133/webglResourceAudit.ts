/** Opt-in browser-test instrumentation. Observes native ownership calls only;
 * never reads GL errors, changes bindings, holds GPU handles, or alters draws.
 * Counts are explicit create/delete balances, NOT driver memory measurements. */
const resourceMethods = {
  texture: ['createTexture', 'deleteTexture'],
  framebuffer: ['createFramebuffer', 'deleteFramebuffer'],
  renderbuffer: ['createRenderbuffer', 'deleteRenderbuffer'],
  buffer: ['createBuffer', 'deleteBuffer'],
  shader: ['createShader', 'deleteShader'],
  program: ['createProgram', 'deleteProgram'],
  vertexArray: ['createVertexArray', 'deleteVertexArray'],
  sampler: ['createSampler', 'deleteSampler'],
  query: ['createQuery', 'deleteQuery'],
  sync: ['fenceSync', 'deleteSync'],
  transformFeedback: ['createTransformFeedback', 'deleteTransformFeedback']
} as const

type ResourceKind = keyof typeof resourceMethods
interface Balance { created: number; deleted: number; unreleased: number }
interface ResourceRecord { context: number; kind: ResourceKind; stack: string }
const installed = new WeakSet<object>()

export interface WebGLResourceAuditSnapshot {
  contextsObserved: number
  totals: Record<ResourceKind, Balance>
  unreleased: number
  allocations: Array<ResourceRecord & { count: number }>
}

export function installWebGLResourceAudit(prototype: object = WebGL2RenderingContext.prototype) {
  if (installed.has(prototype)) throw new Error('WebGL resource audit is already installed')
  const contexts = new WeakMap<object, number>()
  const resources = new WeakMap<object, ResourceRecord>()
  const outstanding = new Set<ResourceRecord>()
  const totals = Object.fromEntries(Object.keys(resourceMethods).map(kind => [kind,
    { created: 0, deleted: 0, unreleased: 0 }])) as Record<ResourceKind, Balance>
  const restorers: Array<() => void> = []
  let nextContext = 0, active = true

  const patch = (name: string, after: (context: object, args: unknown[], result: unknown) => void) => {
    const descriptor = Object.getOwnPropertyDescriptor(prototype, name)
    const original = Reflect.get(prototype, name)
    if (typeof original !== 'function') throw new Error(`Missing WebGL2 method: ${name}`)
    function wrapped(this: object, ...args: unknown[]) {
      const result = Reflect.apply(original, this, args)
      if (active) after(this, args, result)
      return result
    }
    Object.defineProperty(prototype, name, { configurable: true, writable: true,
      enumerable: descriptor?.enumerable ?? false, value: wrapped })
    restorers.push(() => {
      // Never replace a newer extension's method with an old snapshot.
      if (Reflect.get(prototype, name) !== wrapped) return
      if (descriptor) Object.defineProperty(prototype, name, descriptor)
      else Reflect.deleteProperty(prototype, name)
    })
  }
  const stop = () => {
    if (!active) return
    active = false
    for (const restore of restorers.reverse()) restore()
    installed.delete(prototype)
  }
  try {
    for (const [kind, [create, remove]] of Object.entries(resourceMethods) as Array<[ResourceKind, readonly [string, string]]>) {
      patch(create, (context, _args, result) => {
        if (result == null || typeof result !== 'object' || resources.has(result)) return
        if (!contexts.has(context)) contexts.set(context, ++nextContext)
        const record = { context: contexts.get(context)!, kind,
          stack: (new Error().stack ?? '').split('\n').slice(3, 10).join('\n').replace(/\?[^\s)]*/g, '') }
        resources.set(result, record)
        outstanding.add(record)
        totals[kind].created++
        totals[kind].unreleased++
      })
      patch(remove, (_context, args) => {
        const resource = args[0]
        if (resource == null || typeof resource !== 'object') return
        const record = resources.get(resource)
        if (!record || record.kind !== kind || contexts.get(_context) !== record.context || !outstanding.delete(record)) return
        totals[kind].deleted++
        totals[kind].unreleased--
      })
    }
    installed.add(prototype)
  } catch (error) {
    stop()
    throw error
  }

  return {
    snapshot(): WebGLResourceAuditSnapshot {
      const allocations = new Map<string, ResourceRecord & { count: number }>()
      for (const record of outstanding) {
        const key = `${record.context}/${record.kind}/${record.stack}`
        const group = allocations.get(key)
        if (group) group.count++
        else allocations.set(key, { ...record, count: 1 })
      }
      return { contextsObserved: nextContext, unreleased: outstanding.size,
        totals: Object.fromEntries(Object.entries(totals).map(([kind, balance]) => [kind, { ...balance }])) as Record<ResourceKind, Balance>,
        allocations: [...allocations.values()] }
    },
    stop
  }
}
