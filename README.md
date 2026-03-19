# LiveStore — Store.Tag StoreContextId vs StoreTagClass R channel mismatch

`Store.Tag()` returns a `StoreTagClass` type whose methods declare `R = StoreTagClass`, but `yield*` on the tag gives `R = StoreContextId` (the Context.Tag identifier). These are structurally different types, so a layer providing one cannot satisfy the other.

## Reproduction

```bash
bun install
bun run check
```

Remove the `@ts-expect-error` on line 67 to see the actual error.

## Expected

After `Effect.provide(MainStore.storeLayer())`, the effect's R channel should be `never` — both `yield* MainStore` and `MainStore.query()` should be satisfied by the same layer.

## Actual

`StoreContextId` remains in R after provision. The layer provides `StoreTagClass` (eliminating `MainStore.query()`'s requirement), but `yield* MainStore`'s `StoreContextId` requirement is a different type that nothing satisfies.

## Root cause

`StoreTagClass` declares its methods with `R = StoreTagClass`:

```ts
type StoreTagClass = {
  query(sql: string): Effect<string, never, StoreTagClass>  // R = StoreTagClass
  //                                        ^^^^^^^^^^^^^
} & Context.Tag<StoreContextId, StoreRunning>
```

But `yield* tag` in Effect.gen resolves R to `StoreContextId` (the Tag identifier), not `StoreTagClass`. The `as unknown as StoreTagClass` cast in `Store.Tag()` creates this divergence.

## Fix direction

The methods should declare `R = StoreContextId` (matching the Tag identifier):

```ts
type StoreTagClass = {
  query(sql: string): Effect<string, never, StoreContextId>  // matches yield*
} & Context.Tag<StoreContextId, StoreRunning>
```

Or alternatively, make `StoreTagClass` itself extend `Context.Tag` such that the Tag identifier IS `StoreTagClass` (like the `Context.Tag()` class pattern does natively).

## Versions

- effect: 3.20.0
- TypeScript: 5.8.3
- Note: this is NOT EOP-specific — reproduces with and without `exactOptionalPropertyTypes`

## Related Issue
https://github.com/livestorejs/livestore/issues/1103
