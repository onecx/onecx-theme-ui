# Coding Standards — onecx-theme-ui

This project is a theme-management micro-frontend built as a Module Federation remote. The architecture and conventions below reflect the repository and are the source of truth for changes.

## Architecture

```text
src/
  app/
    app.module.ts                       # Standalone-shell application bootstrap
    app.component.ts                    # Application root component
    app-entrypoint.component.ts        # Host integration wrapper
    onecx-theme-remote.module.ts        # Module Federation remote bootstrap
    remotes/
      current-theme-logo/               # Current theme logo web component
      theme-data/                       # Theme and image data web component
    shared/
      generated/                        # Auto-generated API client; do not edit
      models/                           # Theme models and property paths
      image-container/                  # Shared image and fallback rendering
      label.resolver.ts                 # Route breadcrumb resolver
      slot.initializer.ts               # SlotService initialization
      utils.ts                          # Shared Utils object
    theme/
      theme.module.ts                   # Lazy-loaded feature routing
      theme-search/                     # Search and list themes
      theme-create/                     # Create a theme
      theme-import/                     # Import themes
      theme-detail/                     # Theme details, colors, properties, icons, and workspace use
  assets/
    api/                                # OpenAPI specification
    i18n/                               # Translation JSON
    images/                             # Default images
  environments/                         # Environment configuration
```

Use the existing NgModule bootstrap and feature routing with standalone feature components. Do not convert the application wholesale to standalone bootstrap or introduce additional bootstrap architectures.

### Generated API layer

`src/app/shared/generated/` is generated from `src/assets/api/openapi-bff.yaml`; do not edit it manually. Run `npm run apigen` after changing the API contract or generator configuration.

### Build, lint, and test

- `npm start` starts the development server with the configured proxy.
- `npm run build` builds the application using the existing Module Federation configuration.
- `npm run lint` runs Angular ESLint and checks Prettier formatting.
- `npm test` runs Karma/Jasmine in watch mode; `npm run test:ci` runs once with coverage.
- `npm run karma` removes previous reports and runs the CI test command. Test reports are written under `reports/`.
- Karma uses `ChromeHeadlessNoSandbox`; set `CHROME_BIN` to the local Chrome executable when it is not discoverable.

## Angular 20 code style

The project uses Angular 20, TypeScript, PrimeNG, Karma/Jasmine, Prettier, and ESLint flat configuration.

- Use `app-` kebab-case component selectors and `app` camelCase directive selectors.
- Prefer typed code over `any`. Keep imports ordered by Angular, RxJS interop, RxJS, third-party, OneCX, and local imports; combine imports from the same module.
- Use English for comments and documentation.
- Give interactive elements stable IDs following `<app-abbreviation>_<page|dialog|section>_<subsection>_<name>`, plus an accessible label and tooltip where applicable. Bind calculated IDs with `[id]`, not interpolation.
- Use standalone components, OnPush change detection, and `inject()` for dependency injection. Do not import `CommonModule` or `BrowserModule` in standalone component templates; import only the required directives or pipes.

## Component patterns

Group related fields with short section comments such as `// signals`, `// data`, `// dialog`, and `// image`. Define string-literal union types for component-level modes and states when appropriate.

### Signals and component API

- Mark writable and computed signals `readonly`. Keep `computed()` pure: no signal writes, side effects, or DOM access.
- Use `input()`, `output()`, `model()`, and signal queries for normal component APIs. Use `effect()` for reactive side effects and `toSignal()` for observable-to-signal conversion.
- Preserve decorator-based `@Input()` fields required by `ocxRemoteComponent` / `ocxRemoteWebcomponent`, including contract event emitters. Separate component inputs may use signal APIs.
- The application remains zone-based. Do not introduce zoneless change detection without an explicit decision.

### Templates

- Use `@if`, `@for`, and `@switch`, not legacy Angular structural directives. Track collections with unique, stable keys.
- Extract multi-operand conditions into named computed signals. Bind signal values directly and use `async` only for observables not converted to signals.

### Observables and subscriptions

- Use `takeUntilDestroyed(this.destroyRef)` for subscriptions requiring cleanup; do not introduce `@UntilDestroy()`.
- Use a `Subject` and `switchMap` for cancellable HTTP work. Single-emission HTTP calls may subscribe without additional cleanup.
- Use `Subject` for internal event streams. Use `EventEmitter` only for decorator-based outputs or external contracts such as remote inputs and `ocx-slot [outputs]`.

### Data loading and errors

For reloadable streams, prefer a `BehaviorSubject` for data and a `Subject` with `switchMap` as the reload trigger. Map user-visible HTTP errors through `Utils.mapping_error_status()` and log the original error with `console.error('<methodName>', err)`. Where a component uses `exceptionKey`, retain its existing representation and display the translated error through the template.

### Shared utilities

Put shared utility functions in the `Utils` object in `src/app/shared/utils.ts`, not in standalone exports, so Jasmine can spy on them. Reuse existing helpers for URL construction, sorting, error mapping, and typed theme-property paths.

### Locale and slots

- When displaying locale-sensitive dates, derive the format from the user's language and use the existing `UserService` pattern.
- Use `injectInitializedSlotService()` when initializing slot integrations. Convert slot observables to signals when appropriate.
- `ocx-slot [outputs]` requires `EventEmitter` instances; subscribe with `takeUntilDestroyed(this.destroyRef)` where cleanup is needed.

### Theme remote components

The remote components in `src/app/remotes/` implement `ocxRemoteComponent` / `ocxRemoteWebcomponent`. Preserve their `@Input()` remote configuration and event-emitter contracts, configuration initialization, image URL priority, fallback behavior, and image-loading result events. Keep each remote's implementation, spec, `*.component.main.ts`, and `*.component.bootstrap.ts` entry points consistent.

### Theme and OneCX

- Preserve theme creation, import/export, workspace use, properties, colors, and icon API contracts when modifying those features.
- Use the correct permission for each operation and preserve permission-gated behavior.
- Use `PortalMessageService` for user-visible notifications. The portal shell owns the global toast outlet; do not add `ToastModule` or `<p-toast>`.
- Use functional ngx-translate providers for application configuration. Do not add `BrowserAnimationsModule` or `provideAnimations()` to new code; do not remove existing bootstrap configuration as an unrelated change.
- Keep existing OneCX theme styles and avoid overriding PrimeNG internals with `::ng-deep`.

## Testing standards (Karma / Jasmine)

### Standard TestBed setup

Use `TestBed.createComponent()` and configure collaborators explicitly. For a standard feature component, use the following shape, adapted to the component's dependencies:

```typescript
describe('ThemeComponent', () => {
  let component: ThemeComponent
  let fixture: ComponentFixture<ThemeComponent>

  const apiSpy = jasmine.createSpyObj<ThemesAPIService>('ThemesAPIService', ['searchThemes'])

  function initTestComponent(): void {
    fixture = TestBed.createComponent(ThemeComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ThemeComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        providePermissionService(),
        provideTranslateTestingService({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        })
      ]
    })
      .overrideComponent(ThemeComponent, {
        add: { providers: [{ provide: ThemesAPIService, useValue: apiSpy }] }
      })
      .compileComponents()

    TestBed.inject(TranslateService).setFallbackLang('en')
    apiSpy.searchThemes.calls.reset()
    apiSpy.searchThemes.and.returnValue(of({ stream: [] }))
    initTestComponent()
  })
})
```

### Testing rules

- Require 100% statement, branch, function, and line coverage for new or changed code.
- Use real component templates; do not use shallow rendering, `NO_ERRORS_SCHEMA`, or empty template overrides.
- Set signal inputs with `fixture.componentRef.setInput()` and call `fixture.detectChanges()`; prefer change detection over effect-flushing helpers in zone-based tests.
- Mock collaborators with typed Jasmine spies. Reset call counters and default return values before component creation. Keep an initialization helper for recreating the fixture with different spy defaults.
- Provide API mocks with `overrideComponent(..., { add: { providers: [...] } })` for components with a host TestBed context. Use root providers for standalone remote bootstrap dependencies where necessary.
- Load real `de` and `en` translation JSON using `provideTranslateTestingService()` or `TranslateTestingModule.withTranslations(...)`. Add HTTP, router, `provideNoopAnimations()`, and `providePermissionService()` providers where relevant.
- Use native `async`/`await` and `fixture.whenStable()` for asynchronous work. Prefer Jasmine's clock for tests specifically involving timers; do not introduce `fakeAsync` / `tick()` in new tests.
- Test one behavior per `it()` and use the name `should <behavior> when <condition>`. Check the public API before writing assertions.
- Verify diagnostic logging with a test-local `console` spy when logging itself is under test; do not globally silence console output or weaken assertions merely to remove logs.
