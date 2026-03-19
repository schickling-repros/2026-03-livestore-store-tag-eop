/** This is the pattern that WORKS — when the Tag class IS the identifier */
import { Context, Effect, Layer } from 'effect'

interface StoreRunning { readonly query: (sql: string) => string }

class MainStore extends Context.Tag('MainStore')<MainStore, StoreRunning>() {
  static query(sql: string) {
    return Effect.map(MainStore, (store) => store.query(sql))
  }
  static storeLayer() {
    return Layer.succeed(MainStore, { query: (sql) => sql })
  }
}

const program = Effect.gen(function* () {
  const store = yield* MainStore
  const result = yield* MainStore.query('SELECT 1')
  return { direct: store.query('hello'), effect: result }
})

const provided = program.pipe(Effect.provide(MainStore.storeLayer()))
const _check: Effect.Effect<{ direct: string; effect: string }> = provided
