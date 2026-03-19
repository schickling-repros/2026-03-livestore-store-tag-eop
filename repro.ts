/**
 * Minimal reproduction: Store.Tag — StoreContextId vs StoreTagClass R channel mismatch
 *
 * LiveStore's Store.Tag() casts `Tag as unknown as StoreTagClass<S, Id>`.
 * The `StoreTagClass` type declares methods with R = StoreTagClass, but
 * `yield* tag` in Effect.gen gives R = StoreContextId (the Tag identifier).
 * These are different types, so a layer providing StoreTagClass can never
 * satisfy the StoreContextId requirement from yield*.
 *
 * Run: bun run check
 * Expected: no errors
 * Actual: TS2322 — StoreContextId remains in R after Effect.provide
 */

import { Context, Effect, Layer, pipe } from 'effect'

// ── Simulate LiveStore's types ──────────────────────────────────────

declare const StoreContextTypeId: unique symbol

/** Phantom type used as Context.Tag identifier */
interface StoreContextId {
  readonly [StoreContextTypeId]: { readonly storeId: 'main' }
}

interface StoreRunning {
  readonly query: (sql: string) => string
}

/**
 * StoreTagClass — wraps Context.Tag and declares methods with R = StoreTagClass.
 * This is the root cause: R should be StoreContextId (matching the Tag identifier),
 * not StoreTagClass (which is a different, incompatible type).
 */
type StoreTagClass = {
  query(sql: string): Effect.Effect<string, never, StoreTagClass>
  storeLayer(): Layer.Layer<StoreTagClass>
} & Context.Tag<StoreContextId, StoreRunning>

// Factory (mirrors LiveStore's Store.Tag)
function makeStoreTag(): StoreTagClass {
  class Tag extends Context.Tag('MainStore')<Tag, StoreRunning>() {
    // At runtime, query returns Effect with R = Tag (which IS StoreContextId at type level)
    static query(sql: string) { return Effect.map(Tag, (s) => s.query(sql)) }
    static storeLayer() { return Layer.succeed(Tag, { query: (sql) => sql }) }
  }
  // The cast creates the mismatch: Tag's R = StoreContextId, but StoreTagClass says R = StoreTagClass
  return Tag as unknown as StoreTagClass
}

const MainStore = makeStoreTag()

// ── Bug: R channel has both StoreContextId (from yield*) and StoreTagClass (from .query()) ──

const program = Effect.gen(function* () {
  const store = yield* MainStore           // R += StoreContextId
  const result = yield* MainStore.query('SELECT 1')  // R += StoreTagClass
  return { direct: store.query('hello'), effect: result }
})

// After providing the layer, StoreTagClass is eliminated from R,
// but StoreContextId remains — nothing provides it.
const provided = pipe(program, Effect.provide(MainStore.storeLayer()))

// @ts-expect-error — StoreContextId is still in R, cannot assign to Effect<..., never>
const _check: Effect.Effect<{ direct: string; effect: string }> = provided
