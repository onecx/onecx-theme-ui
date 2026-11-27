import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideNoopAnimations } from '@angular/platform-browser/animations'
import { TranslateTestingModule } from 'ngx-translate-testing'
import { of, throwError } from 'rxjs'

import { PortalMessageService } from '@onecx/angular-integration-interface'

import { IconsInternalAPIService } from 'src/app/shared/generated'

import { ThemeIconsetsComponent } from './theme-iconsets.component'

describe('ThemeIconsetsComponent', () => {
  let component: ThemeIconsetsComponent
  let fixture: ComponentFixture<ThemeIconsetsComponent>

  const iconsApiSpy = jasmine.createSpyObj<IconsInternalAPIService>('IconsInternalAPIService', [
    'findIconSetsByRefId',
    'uploadIconSet',
    'deleteIconSetByRefIdAndPrefix'
  ])
  const msgServiceSpy = jasmine.createSpyObj<PortalMessageService>('PortalMessageService', ['success', 'error'])
  const iconSets = [
    { refId: 'theme', prefix: 'mdi' },
    { refId: 'theme', prefix: 'fa' }
  ]

  function initTestComponent(): void {
    fixture = TestBed.createComponent(ThemeIconsetsComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  }

  function activate(name = 'theme'): void {
    fixture.componentRef.setInput('themeName', name)
    fixture.componentRef.setInput('activated', true)
    fixture.detectChanges()
  }

  function selectFile(file?: File): HTMLInputElement {
    const input = fixture.nativeElement.querySelector('#th_detail_iconsets_upload_input') as HTMLInputElement
    Object.defineProperty(input, 'files', { value: file ? [file] : [], configurable: true })
    input.dispatchEvent(new Event('change'))
    return input
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ThemeIconsetsComponent,
        TranslateTestingModule.withTranslations({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        }).withDefaultLanguage('en')
      ],
      providers: [provideNoopAnimations()]
    })
      .overrideComponent(ThemeIconsetsComponent, {
        add: {
          providers: [
            { provide: IconsInternalAPIService, useValue: iconsApiSpy },
            { provide: PortalMessageService, useValue: msgServiceSpy }
          ]
        }
      })
      .compileComponents()
  })

  beforeEach(() => {
    spyOn(console, 'error')
    iconsApiSpy.findIconSetsByRefId.calls.reset()
    iconsApiSpy.uploadIconSet.calls.reset()
    iconsApiSpy.deleteIconSetByRefIdAndPrefix.calls.reset()
    msgServiceSpy.success.calls.reset()
    msgServiceSpy.error.calls.reset()
    iconsApiSpy.findIconSetsByRefId.and.returnValue(of({ iconSets }) as any)
    iconsApiSpy.uploadIconSet.and.returnValue(of({}) as any)
    iconsApiSpy.deleteIconSetByRefIdAndPrefix.and.returnValue(of({}) as any)

    initTestComponent()
  })

  it('should not load iconsets when the tab is not activated', () => {
    expect(iconsApiSpy.findIconSetsByRefId).not.toHaveBeenCalled()
  })

  it('should not load iconsets when no theme name is given', () => {
    activate('')

    expect(iconsApiSpy.findIconSetsByRefId).not.toHaveBeenCalled()
  })

  it('should load iconsets when the tab is activated', () => {
    activate()

    expect(iconsApiSpy.findIconSetsByRefId).toHaveBeenCalledOnceWith({ refId: 'theme' })
    expect(component.iconSets()).toEqual(iconSets)
  })

  it('should use an empty list when the response contains no iconsets', () => {
    iconsApiSpy.findIconSetsByRefId.and.returnValue(of({}) as any)

    activate()

    expect(component.iconSets()).toEqual([])
  })

  it('should display a tile with the prefix for each iconset', () => {
    activate()

    const title = fixture.nativeElement.querySelector('#th_detail_iconsets_card_mdi_prefix') as HTMLElement
    expect(title.textContent?.trim()).toBe('mdi')
  })

  it('should display a hint when there are no iconsets', () => {
    iconsApiSpy.findIconSetsByRefId.and.returnValue(of({ iconSets: [] }) as any)

    activate()

    expect(fixture.nativeElement.querySelector('#th_detail_iconsets_no_data_message')).toBeTruthy()
  })

  it('should set exceptionKey and display the error when loading fails', () => {
    iconsApiSpy.findIconSetsByRefId.and.returnValue(throwError(() => ({ status: 404 })))

    activate()

    expect(component.exceptionKey()).toBe('EXCEPTIONS.HTTP_STATUS_404.THEME')
    expect(fixture.nativeElement.querySelector('#th_detail_iconsets_error_message')).toBeTruthy()
  })

  it('should clear the iconsets when the tab is deactivated', () => {
    activate()

    fixture.componentRef.setInput('activated', false)
    fixture.detectChanges()

    expect(component.iconSets()).toEqual([])
  })

  describe('onFileSelected', () => {
    const file = new File(['{"prefix":"mdi"}'], 'mdi.json', { type: 'application/json' })

    it('should upload the file and reload the iconsets', () => {
      activate()
      iconsApiSpy.findIconSetsByRefId.calls.reset()

      selectFile(file)

      expect(iconsApiSpy.uploadIconSet).toHaveBeenCalledOnceWith({ refId: 'theme', body: file })
      expect(msgServiceSpy.success).toHaveBeenCalledWith({ summaryKey: 'ICONSET.UPLOAD.OK' })
      expect(iconsApiSpy.findIconSetsByRefId).toHaveBeenCalledOnceWith({ refId: 'theme' })
    })

    it('should reset the file input to allow selecting the same file again', () => {
      activate()

      const input = selectFile(file)

      expect(input.value).toBe('')
    })

    it('should display an error when the upload fails', () => {
      activate()
      iconsApiSpy.uploadIconSet.and.returnValue(throwError(() => new Error('failed')))

      selectFile(file)

      expect(msgServiceSpy.error).toHaveBeenCalledWith({ summaryKey: 'ICONSET.UPLOAD.NOK' })
    })

    it('should display a specific error when the iconset already exists', () => {
      activate()
      iconsApiSpy.uploadIconSet.and.returnValue(
        throwError(() => ({ status: 400, error: { errorCode: 'ICONSET_ALREADY_EXISTS' } }))
      )

      selectFile(file)

      expect(msgServiceSpy.error).toHaveBeenCalledWith({ summaryKey: 'ICONSET.UPLOAD.EXISTS' })
    })

    it('should not upload when no file was selected', () => {
      activate()

      selectFile()

      expect(iconsApiSpy.uploadIconSet).not.toHaveBeenCalled()
    })

    it('should not upload when no theme name is given', () => {
      selectFile(file)

      expect(iconsApiSpy.uploadIconSet).not.toHaveBeenCalled()
    })
  })

  describe('onDelete', () => {
    it('should delete the iconset without confirmation and reload the iconsets', () => {
      activate()
      iconsApiSpy.findIconSetsByRefId.calls.reset()

      const button = fixture.nativeElement.querySelector('#th_detail_iconsets_action_delete_mdi button') as HTMLElement
      button.click()

      expect(iconsApiSpy.deleteIconSetByRefIdAndPrefix).toHaveBeenCalledOnceWith({ refId: 'theme', prefix: 'mdi' })
      expect(msgServiceSpy.success).toHaveBeenCalledWith({ summaryKey: 'ICONSET.DELETE.OK' })
      expect(iconsApiSpy.findIconSetsByRefId).toHaveBeenCalledOnceWith({ refId: 'theme' })
    })

    it('should display an error when the deletion fails', () => {
      iconsApiSpy.deleteIconSetByRefIdAndPrefix.and.returnValue(throwError(() => new Error('failed')))

      component.onDelete(iconSets[0])

      expect(msgServiceSpy.error).toHaveBeenCalledWith({ summaryKey: 'ICONSET.DELETE.NOK' })
    })
  })

  it('should open the file dialog when the add button is clicked', () => {
    activate()
    const input = fixture.nativeElement.querySelector('#th_detail_iconsets_upload_input') as HTMLInputElement
    const clickSpy = spyOn(input, 'click')

    const button = fixture.nativeElement.querySelector('#th_detail_iconsets_action_add button') as HTMLElement
    button.click()

    expect(clickSpy).toHaveBeenCalled()
  })
})
