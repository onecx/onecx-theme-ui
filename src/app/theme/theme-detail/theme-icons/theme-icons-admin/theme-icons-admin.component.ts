import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, output, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { TranslateModule } from '@ngx-translate/core'
import { catchError, finalize, map, Observable, of, Subject, switchMap } from 'rxjs'

import { AccordionModule } from 'primeng/accordion'
import { ButtonModule } from 'primeng/button'
import { MessageModule } from 'primeng/message'
import { TooltipModule } from 'primeng/tooltip'

import { AngularAcceleratorModule } from '@onecx/angular-accelerator'
import { PortalMessageService } from '@onecx/angular-integration-interface'

import { Icon, IconSet, IconsInternalAPIService } from 'src/app/shared/generated'
import { Utils } from 'src/app/shared/utils'

import { ThemeIconListComponent } from '../theme-icon-list/theme-icon-list.component'

@Component({
  selector: 'app-theme-icons-admin',
  standalone: true,
  imports: [
    AngularAcceleratorModule,
    AccordionModule,
    ButtonModule,
    MessageModule,
    ThemeIconListComponent,
    TooltipModule,
    TranslateModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './theme-icons-admin.component.html',
  styleUrls: ['./theme-icons-admin.component.scss']
})
export class ThemeIconsAdminComponent {
  private readonly iconsApi = inject(IconsInternalAPIService)
  private readonly msgService = inject(PortalMessageService)
  private readonly destroyRef = inject(DestroyRef)
  // signals
  public readonly themeName = input<string | undefined>()
  // true as soon as the user selected the tab: triggers loading the iconsets
  public readonly activated = input<boolean>(false)
  // an icon was changed elsewhere (e.g. locked); it replaces the icon with the same id
  public readonly updatedIcon = input<Icon | undefined>()
  public readonly iconFilterValue = input<string>('')
  // the user selected an icon in a panel; the parent shows its details
  public readonly iconSelected = output<Icon | undefined>()
  // the icons of the loaded panels changed; the parent passes the count to the detail pane
  public readonly iconsLoaded = output<number>()
  public readonly iconSets = signal<IconSet[]>([])
  public readonly loading = signal(false)
  public readonly exceptionKey = signal<string | undefined>(undefined)
  // accordion: prefixes of the opened panels, the icons are loaded when a panel is opened
  public readonly openPanels = signal<string[]>([])
  public readonly iconsByPrefix = signal<Record<string, Icon[]>>({})
  public readonly loadingPrefixes = signal<string[]>([])
  // data
  private readonly loadTrigger$ = new Subject<string>()

  constructor() {
    this.loadTrigger$
      .pipe(
        switchMap((refId) => {
          this.loading.set(true)
          this.exceptionKey.set(undefined)
          return this.iconsApi.findIconSetsByRefId({ refId }).pipe(
            map((response) => {
              const is = response.iconSets ?? []
              is.sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))
              return is
            }),
            catchError((err): Observable<IconSet[]> => {
              this.exceptionKey.set('EXCEPTIONS.HTTP_STATUS_' + Utils.mapping_error_status(err.status) + '.ICONSETS')
              console.error('findIconSetsByRefId', err)
              return of([])
            }),
            finalize(() => this.loading.set(false))
          )
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((iconSets) => this.iconSets.set(iconSets))

    effect(() => {
      const name = this.themeName()
      if (this.activated() && name) this.loadTrigger$.next(name)
      else this.resetData()
    })

    effect(() => {
      const updated = this.updatedIcon()
      const prefix = updated?.prefix
      if (!updated || !prefix) return
      this.iconsByPrefix.update((byPrefix) =>
        prefix in byPrefix
          ? {
              ...byPrefix,
              [prefix]: byPrefix[prefix].map((i) => (i.id === updated.id ? updated : i))
            }
          : byPrefix
      )
    })
    // the parent shows the hint only while icons exist
    effect(() => this.iconsLoaded.emit(Object.values(this.iconsByPrefix()).reduce((sum, list) => sum + list.length, 0)))
  }

  public onPanelChange(value: string | number | string[] | number[] | null | undefined): void {
    const prefixes = (Array.isArray(value) ? value : [value]).filter((v) => v != null).map(String)
    this.openPanels.set(prefixes)
    prefixes.forEach((prefix) => this.loadIcons(prefix))
  }

  public isLoadingIcons(prefix: string): boolean {
    return this.loadingPrefixes().includes(prefix)
  }

  private loadIcons(prefix: string): void {
    const refId = this.themeName()
    if (!refId || prefix in this.iconsByPrefix() || this.isLoadingIcons(prefix)) return
    this.loadingPrefixes.update((prefixes) => [...prefixes, prefix])
    this.iconsApi
      .findIconsByCriteria({ refId, iconCriteria: { prefix } })
      .pipe(finalize(() => this.loadingPrefixes.update((prefixes) => prefixes.filter((p) => p !== prefix))))
      .subscribe({
        next: (response) => this.iconsByPrefix.update((icons) => ({ ...icons, [prefix]: response.icons ?? [] })),
        error: (err) => {
          console.error('findIconsByCriteria', err)
          this.msgService.error({
            summaryKey: 'ICONSET.ICONS.LOAD_ERROR',
            detailKey: 'EXCEPTIONS.HTTP_STATUS_' + Utils.mapping_error_status(err.status) + '.ICONSETS'
          })
        }
      })
  }

  private resetData(): void {
    this.iconSets.set([])
    this.openPanels.set([])
    this.iconsByPrefix.set({})
    this.loadingPrefixes.set([])
  }

  // the icons of the opened panels are loaded again, e.g. after an upload
  private reloadOpenPanels(): void {
    this.iconsByPrefix.set({})
    this.openPanels().forEach((prefix) => this.loadIcons(prefix))
  }

  // Upload a new icon set
  public onFileSelected(ev: Event): void {
    const input = ev.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = '' // allow selecting the same file again
    const refId = this.themeName()
    if (!file || !refId) return
    this.iconsApi.uploadIconSet({ refId, body: file }).subscribe({
      next: () => {
        this.msgService.success({ summaryKey: 'ICONSET.UPLOAD.OK' })
        this.loadTrigger$.next(refId)
        this.reloadOpenPanels()
      },
      error: (err) => {
        console.error('uploadIconSet', err)
        const alreadyExists = err?.error?.errorCode === 'ICONSET_ALREADY_EXISTS'
        this.msgService.error({
          summaryKey: alreadyExists ? 'ICONSET.UPLOAD.EXISTS' : 'ICONSET.UPLOAD.NOK',
          detailKey: 'EXCEPTIONS.HTTP_STATUS_' + Utils.mapping_error_status(err.status) + '.ICONSETS'
        })
      }
    })
  }

  public onDelete(iconSet: IconSet): void {
    this.iconsApi.deleteIconSetByRefIdAndPrefix({ refId: iconSet.refId, prefix: iconSet.prefix }).subscribe({
      next: () => {
        this.msgService.success({ summaryKey: 'ICONSET.DELETE.OK' })
        this.openPanels.update((prefixes) => prefixes.filter((p) => p !== iconSet.prefix))
        this.iconsByPrefix.update(({ [iconSet.prefix]: _removed, ...icons }) => icons)
        this.loadTrigger$.next(iconSet.refId)
      },
      error: (err) => {
        console.error('deleteIconSetByRefIdAndPrefix', err)
        this.msgService.error({
          summaryKey: 'ICONSET.DELETE.NOK',
          detailKey: 'EXCEPTIONS.HTTP_STATUS_' + Utils.mapping_error_status(err.status) + '.ICONSETS'
        })
      }
    })
  }
}
