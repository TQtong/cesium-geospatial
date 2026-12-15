interface SkyResource {
  destroy(): unknown
  isDestroyed?(): boolean
  readonly cleanupFailures?: readonly unknown[]
}

class SkyResourceCleanupError extends Error {
  constructor(message: string, readonly errors: unknown[], readonly cause?: unknown) {
    super(`[CesiumEffects] ${message}`)
    this.name = 'SkyResourceCleanupError'
  }
}

/** Own only resources created by the sky carrier, never borrowed LUTs/context. */
export class SkyResourceScope {
  private readonly resources: SkyResource[] = []

  own<T extends SkyResource>(resource: T): T {
    this.resources.push(resource)
    return resource
  }

  destroy(): void {
    const failures: unknown[] = []
    // Reverse allocation order releases FBOs before their borrowed attachments.
    // A failed resource remains owned for a later retry; successful ones do not.
    for (let index = this.resources.length - 1; index >= 0; index--) {
      const resource = this.resources[index]
      try {
        if (!resource.isDestroyed?.()) resource.destroy()
        // Some nested owners are one-shot and retain failed leaf releases in
        // diagnostics. Their later no-op destroy is not a successful retry.
        if (resource.cleanupFailures?.length) {
          throw new SkyResourceCleanupError('sky child retains cleanup failures', [...resource.cleanupFailures])
        }
        this.resources.splice(index, 1)
      } catch (error) {
        failures.push(error)
      }
    }
    if (failures.length > 0) {
      throw new SkyResourceCleanupError('sky resource cleanup failed', failures)
    }
  }

  rollback(cause: unknown): never {
    try {
      this.destroy()
    } catch (error) {
      throw new SkyResourceCleanupError('sky initialization and cleanup failed', [cause, error], cause)
    }
    throw cause
  }
}
