import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { TranslateModule } from '@ngx-translate/core'
import { catchError, finalize, map, of, Subject, switchMap } from 'rxjs'

import { ButtonModule } from 'primeng/button'
import { CardModule } from 'primeng/card'
import { MessageModule } from 'primeng/message'
import { TooltipModule } from 'primeng/tooltip'

import { PortalMessageService } from '@onecx/angular-integration-interface'

import { IconSet, IconsInternalAPIService } from 'src/app/shared/generated'
import { Utils } from 'src/app/shared/utils'

@Component({
  selector: 'app-theme-iconsets',
  standalone: true,
  imports: [ButtonModule, CardModule, MessageModule, TooltipModule, TranslateModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './theme-iconsets.component.html',
  styleUrl: './theme-iconsets.component.scss'
})
export class ThemeIconsetsComponent {
  private readonly iconsApi = inject(IconsInternalAPIService)
  private readonly msgService = inject(PortalMessageService)
  private readonly destroyRef = inject(DestroyRef)
  // signals
  public readonly themeName = input<string | undefined>()
  // true as soon as the user selected the tab: triggers loading the iconsets
  public readonly activated = input<boolean>(false)
  public readonly iconSets = signal<IconSet[]>([])
  public readonly loading = signal(false)
  public readonly exceptionKey = signal<string | undefined>(undefined)
  // data
  private readonly loadTrigger$ = new Subject<string>()

  constructor() {
    this.loadTrigger$
      .pipe(
        switchMap((refId) => {
          this.loading.set(true)
          this.exceptionKey.set(undefined)
          return this.iconsApi.findIconSetsByRefId({ refId }).pipe(
            map((response) => response.iconSets ?? []),
            catchError((err) => {
              this.exceptionKey.set('EXCEPTIONS.HTTP_STATUS_' + Utils.mapping_error_status(err.status) + '.THEME')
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
      else this.iconSets.set([])
    })
  }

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
      },
      error: (err) => {
        console.error('uploadIconSet', err)
        const alreadyExists = err?.error?.errorCode === 'ICONSET_ALREADY_EXISTS'
        this.msgService.error({ summaryKey: alreadyExists ? 'ICONSET.UPLOAD.EXISTS' : 'ICONSET.UPLOAD.NOK' })
      }
    })
  }

  public onDelete(iconSet: IconSet): void {
    this.iconsApi.deleteIconSetByRefIdAndPrefix({ refId: iconSet.refId, prefix: iconSet.prefix }).subscribe({
      next: () => {
        this.msgService.success({ summaryKey: 'ICONSET.DELETE.OK' })
        this.loadTrigger$.next(iconSet.refId)
      },
      error: (err) => {
        console.error('deleteIconSetByRefIdAndPrefix', err)
        this.msgService.error({ summaryKey: 'ICONSET.DELETE.NOK' })
      }
    })
  }
}
