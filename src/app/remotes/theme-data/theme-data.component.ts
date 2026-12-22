import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  EventEmitter,
  inject,
  input,
  Input
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { AsyncPipe, Location } from '@angular/common'
import { TranslateModule } from '@ngx-translate/core'
import { BehaviorSubject, catchError, first, map, Observable, of, ReplaySubject } from 'rxjs'

import {
  AngularRemoteComponentsModule,
  ocxRemoteComponent,
  ocxRemoteWebcomponent,
  SLOT_SERVICE,
  SlotService
} from '@onecx/angular-remote-components'
import { AngularAcceleratorModule } from '@onecx/angular-accelerator'
import { REMOTE_COMPONENT_CONFIG, RemoteComponentConfig } from '@onecx/angular-utils'
import { AppConfigService } from '@onecx/angular-integration-interface'

import {
  Configuration,
  Theme,
  ThemesAPIService,
  SearchThemeRequest,
  SearchThemeResponse
} from 'src/app/shared/generated'
import { Utils, LogoRefType } from 'src/app/shared/utils'
import { environment } from 'src/environments/environment'

type DataType = 'logo' | 'logo-small' | 'favicon' | 'themes' | 'theme'
export type ExtendedTheme = Theme & { bffImageUrl?: string }

@Component({
  selector: 'app-theme-data',
  standalone: true,
  imports: [AngularAcceleratorModule, AngularRemoteComponentsModule, AsyncPipe, TranslateModule],
  providers: [{ provide: SLOT_SERVICE, useExisting: SlotService }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './theme-data.component.html'
})
export class OneCXThemeDataComponent implements ocxRemoteComponent, ocxRemoteWebcomponent {
  private readonly remoteComponentConfig = inject<ReplaySubject<RemoteComponentConfig>>(REMOTE_COMPONENT_CONFIG)
  private readonly appConfigService = inject(AppConfigService)
  private readonly destroyRef = inject(DestroyRef)
  private readonly slotService = inject(SlotService)
  private readonly themeApi = inject(ThemesAPIService)
  // input
  readonly refresh = input(false) // on any change here a reload is triggered
  readonly dataType = input<DataType>('theme') // which response data is expected
  readonly themeName = input<string>() // search parameter
  readonly imageId = input<string>()
  readonly imageUrl = input<string>()
  readonly imageStyleClass = input<string>()
  readonly useDefaultLogo = input(false) // used if logo loading failed
  readonly logPrefix = input<string>()
  readonly logEnabled = input(false)

  @Input() set ocxRemoteComponentConfig(config: RemoteComponentConfig) {
    this.ocxInitRemoteComponent(config)
  }
  // output
  @Input() themes = new EventEmitter<ExtendedTheme[]>()
  @Input() theme = new EventEmitter<ExtendedTheme>()
  @Input() imageLoadingFailed = new EventEmitter<boolean>() // deprecated
  @Input() imageLoadingResult = new EventEmitter<boolean>()

  public themes$: Observable<ExtendedTheme[]> | undefined
  public theme$: Observable<ExtendedTheme> | undefined
  public imageUrl$ = new BehaviorSubject<string | undefined>(undefined)
  public defaultImageUrl: string | undefined = undefined

  // initialize this component as remote
  public ocxInitRemoteComponent(config: RemoteComponentConfig): void {
    this.appConfigService.init(config.baseUrl).catch((err) => console.error(err))
    this.remoteComponentConfig.next(config)
    this.slotService.init().catch((err) => console.error(err))
    this.themeApi.configuration = new Configuration({
      basePath: Location.joinWithSlash(config.baseUrl, environment.apiPrefix)
    })
    if (environment.DEFAULT_LOGO_PATH)
      this.defaultImageUrl = Utils.prepareUrlPath(config.baseUrl, environment.DEFAULT_LOGO_PATH)
  }

  /**
   * Prepare searches on each change
   */
  constructor() {
    effect(() => {
      const dataType = this.dataType()
      const themeName = this.themeName()
      const imageUrl = this.imageUrl()
      if (dataType === 'themes') this.getThemes()
      if (dataType === 'theme') this.getTheme()
      if ((themeName && ['logo', 'logo-small', 'favicon'].includes(dataType)) || imageUrl) {
        // start image existence life cycle here: url => image => default (opt)
        this.imageUrl$.next(this.getImageUrl(themeName, 'url'))
      }
    })
  }

  /**
   * THEMES
   */
  private getThemes(): void {
    const criteria: SearchThemeRequest = {
      name: this.themeName(),
      pageSize: 1000
    }
    this.themes$ = this.themeApi.searchThemes({ searchThemeRequest: criteria }).pipe(
      first(),
      map((response: SearchThemeResponse) => {
        let themes: ExtendedTheme[] = []
        if (response.stream && response.stream?.length > 0) {
          themes = response.stream.map((item) => {
            return {
              ...item,
              bffImageUrl: Utils.bffImageUrl(this.themeApi.configuration.basePath, item.name, LogoRefType.Logo)
            } as ExtendedTheme
          })
          themes.sort(Utils.sortByDisplayName)
        }
        return themes
      }),
      catchError((err): Observable<ExtendedTheme[]> => {
        console.error('onecx-theme-data.searchThemes', err)
        return of([])
      })
    )
    this.themes$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(this.themes)
  }

  /**
   * THEME
   */
  private getTheme() {
    const themeName = this.themeName()
    if (!themeName) return
    this.theme$ = this.themeApi.getThemeByName({ name: themeName }).pipe(
      first(),
      map((data) => {
        const theme: ExtendedTheme = data.resource
        if (theme) {
          theme.bffImageUrl = Utils.bffImageUrl(this.themeApi.configuration.basePath, theme.name, LogoRefType.Logo)
        }
        return theme
      }),
      catchError((err) => {
        console.error('onecx-theme-data.getThemeByName', err)
        return of({} as ExtendedTheme)
      })
    )
    this.theme$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(this.theme)
  }

  /**
   * Image
   */
  public onImageLoad() {
    this.log('onImageLoad => ok')
    this.imageLoadingFailed.emit(false)
    this.imageLoadingResult.emit(true)
  }

  // try next prio level depending on previous used URL
  public onImageLoadError(usedUrl: string | undefined): void {
    this.log('onImageLoadError using => ' + usedUrl)
    if (usedUrl === this.imageUrl()) {
      this.imageUrl$.next(this.getImageUrl(this.themeName(), 'image'))
    } else if (usedUrl === this.getImageUrl(this.themeName(), 'image')) {
      this.imageUrl$.next(this.getImageUrl(this.themeName(), 'default'))
    }
  }

  public getImageUrl(themeName: string | undefined, prioType: string): string | undefined {
    if (!prioType || !['logo', 'logo-small', 'favicon'].includes(this.dataType() ?? 'unknown')) return undefined
    this.log('getImageUrl on prioType => ' + prioType)

    // if URL exist
    if (['url'].includes(prioType) && this.imageUrl() && this.imageUrl() !== '') {
      this.log('getImageUrl => ' + this.imageUrl())
      return this.imageUrl()
    } else if (['url', 'image'].includes(prioType)) {
      this.log(
        'getImageUrl => ' +
          Utils.bffImageUrl(this.themeApi.configuration.basePath, themeName, this.dataType() as LogoRefType)
      )
      return Utils.bffImageUrl(this.themeApi.configuration.basePath, themeName, this.dataType() as LogoRefType)
    } else if (['url', 'image', 'default'].includes(prioType) && this.useDefaultLogo() && this.defaultImageUrl !== '') {
      // if user wants to have the default (as asset)
      return this.defaultImageUrl
    }
    this.log('getImageUrl => stop')
    this.imageLoadingFailed.emit(true) // finally inform caller about impossibility
    this.imageLoadingResult.emit(false)
    return undefined
  }

  private log(text: string) {
    if (this.logEnabled()) console.info('onecx-theme-data: ' + (this.logPrefix() ?? '') + ' => ' + text)
  }
}
