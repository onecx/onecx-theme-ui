import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { TranslateModule } from '@ngx-translate/core'
import { catchError, finalize, map, of, Subject, switchMap } from 'rxjs'

import { AccordionModule } from 'primeng/accordion'
import { ButtonModule } from 'primeng/button'
import { MessageModule } from 'primeng/message'
import { TooltipModule } from 'primeng/tooltip'

import { AngularAcceleratorModule } from '@onecx/angular-accelerator'
import { PortalMessageService } from '@onecx/angular-integration-interface'

import { Icon, IconSet, IconsInternalAPIService } from 'src/app/shared/generated'
import { Utils } from 'src/app/shared/utils'

import { ThemeIconListComponent } from './theme-icon-list/theme-icon-list.component'

@Component({
  selector: 'app-theme-icons',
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
  templateUrl: './theme-icons.component.html',
  styleUrls: ['./theme-icons.component.scss']
})
export class ThemeIconsComponent {
  private readonly iconsApi = inject(IconsInternalAPIService)
  private readonly msgService = inject(PortalMessageService)
  private readonly destroyRef = inject(DestroyRef)
  // signals
  public readonly themeName = input<string | undefined>()
  public readonly isCurrentTheme = input.required<boolean>()
  // true as soon as the user selected the tab: triggers loading the iconsets
  public readonly activated = input<boolean>(false)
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
            catchError((err) => {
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

  // the user toggled the locked state of the selected icon; only the locked field is sent
  public onLockedChange(change: { id: string; prefix: string; locked: boolean }): void {
    const refId = this.themeName()
    if (!refId) return
    this.iconsApi.updateIcon({ refId, id: change.id, updateIcon: { locked: change.locked } }).subscribe({
      next: () => {
        this.msgService.success({ summaryKey: 'ICONSET.ICONS.DETAIL.UPDATE_OK' })
        this.iconsByPrefix.update((icons) => {
          const list = icons[change.prefix]
          if (!list) return icons
          return {
            ...icons,
            [change.prefix]: list.map((icon) => (icon.id === change.id ? { ...icon, locked: change.locked } : icon))
          }
        })
      },
      error: (err) => {
        console.error('updateIcon', err)
        this.msgService.error({
          summaryKey: 'ICONSET.ICONS.DETAIL.UPDATE_NOK',
          detailKey: 'EXCEPTIONS.HTTP_STATUS_' + Utils.mapping_error_status(err.status) + '.ICON'
        })
      }
    })
  }
}
