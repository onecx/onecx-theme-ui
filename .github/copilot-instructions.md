# Coding Standards

All code changes and architectural decisions must adhere to [coding_standards.md](../coding_standards.md).

## Project overview

Angular 20 theme-management micro-frontend with **standalone components**, **OnPush change detection**, and Module Federation. Preserve the existing NgModule bootstrap and feature routing; do not convert the application wholesale to standalone bootstrap.

Testing framework: **Karma + Jasmine** — do NOT replace with Jest or add Jest dependencies.

Linting uses the ESLint **flat config** (`eslint.config.mjs`) and Prettier.

## Before changing code

- Read `package.json` and `angular.json` before any change.
- Follow the existing coding style precisely. Do not edit the generated API client manually.
- Remove unused imports. Before removing a module import, verify it is not used in the template.
- After changing a component, check its template, spec, and every usage of its public API.
- Explain breaking changes before modifying code. Use English for comments and documentation.

### Import section order

```text
Angular (@angular/core, @angular/common, @angular/forms, …)
RxJS interop (@angular/core/rxjs-interop)
RxJS (rxjs, rxjs/operators)
Third-party (primeng/*, ngx-translate/*, file-saver, …)
OneCX (@onecx/*)
Local (src/app/*)
```

- Add a blank line between import sections; combine and alphabetize imports from the same module.
- Do not introduce NgModules for new components. Retain the existing bootstrap and routing NgModules.
- Avoid redundant template imports in specs; standalone components contain their own template dependencies.

## Angular 20 patterns

### Components and API

- New components are standalone and use `ChangeDetectionStrategy.OnPush` and `inject()`; do not inject through constructor parameters.
- Do not import `CommonModule` or `BrowserModule` into component templates; import only the needed standalone directives or pipes.
- Use `input()`, `input.required()`, `output()`, `model()`, `viewChild()`, `viewChildren()`, and `contentChildren()` instead of decorator-based component APIs.
- **Remote contract exception:** components implementing `ocxRemoteComponent` / `ocxRemoteWebcomponent` retain `@Input()` for the web-component interface, including contract `EventEmitter` fields. Separate local inputs may use signals.

### Signals and observables

- Mark writable and computed signals `readonly`. Keep `computed()` pure; use `effect()` for side effects.
- Convert observables to signals with `toSignal()` when appropriate. The app remains zone-based; do not migrate to zoneless change detection without an explicit decision.
- Use `takeUntilDestroyed(this.destroyRef)` for subscriptions requiring cleanup. Do not introduce `@UntilDestroy()`.
- Use `Subject` plus `switchMap` for cancellable HTTP work; single-emission HTTP calls may subscribe without explicit cleanup.
- Use `Subject` for internal event streams. `EventEmitter` is reserved for decorator-based or external API contracts, such as remote inputs or `ocx-slot [outputs]`.

### Templates and Angular 20 migration

- Use `@if`, `@for`, and `@switch`, not `*ngIf`, `*ngFor`, or `*ngSwitch`. Choose unique, stable keys for `@for`.
- Extract conditions with more than one operand into named computed signals. Bind signal values directly; use `async` only for observables not converted to signals.
- Do not add `BrowserAnimationsModule` or `provideAnimations()` to new code; preserve existing bootstrap configuration unless the task explicitly changes it.
- Use functional ngx-translate providers (`provideTranslateService()`, `provideTranslateLoader(OnecxTranslateLoader)`, and `provideMissingTranslationHandler(MultiLanguageMissingTranslationHandler)`) for application configuration.
- Generated content under `src/app/shared/generated/**` must not be edited manually.

### Theme and OneCX

- Use `PortalMessageService` from `@onecx/angular-integration-interface` for user-visible messages; the portal shell owns the toast outlet. Do not add `ToastModule` or `<p-toast>`.
- Preserve theme and icon API contracts, remote web-component inputs, permissions, and theme image fallback behavior.
- Keep shared utilities in the `Utils` object in `src/app/shared/utils.ts` so Jasmine can spy on them.

## Testing (Karma + Jasmine)

- Require **100% coverage** of statements, branches, functions, and lines for new or changed code.
- Use `TestBed.createComponent()`; do not use shallow rendering, `NO_ERRORS_SCHEMA`, or empty template overrides.
- Set signal inputs with `fixture.componentRef.setInput('name', value)` and call `fixture.detectChanges()`.
- Test one behavior per `it()` and name tests `should <behavior> when <condition>`.
- Mock services with `jasmine.createSpyObj()` and Jasmine spies. Reset spies and default return values before creating the fixture; keep a local initialization helper.
- Provide API collaborators using `overrideComponent(..., { add: { providers: [...] } })` where a host TestBed context exists; use root providers for remote bootstrap dependencies where necessary.
- Use real translation JSON from `src/assets/i18n` via `provideTranslateTestingService()` or `TranslateTestingModule.withTranslations(...)`.
- Add `provideNoopAnimations()` and `providePermissionService()` when needed for the component under test. Prefer `fixture.detectChanges()` over effect-flushing helpers in zone-based tests.
- Use native `async`/`await` and `fixture.whenStable()` for asynchronous tasks; prefer Jasmine's clock for timer-driven behavior over introducing `fakeAsync` / `tick()`.
- When testing opt-in console logging, assert messages with a test-local spy rather than emitting diagnostic messages or globally suppressing logs.