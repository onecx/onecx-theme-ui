import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideNoopAnimations } from '@angular/platform-browser/animations'
import { TranslateTestingModule } from 'ngx-translate-testing'
import { of, throwError } from 'rxjs'

import { PortalMessageService } from '@onecx/angular-integration-interface'

import { IconsInternalAPIService } from 'src/app/shared/generated'

import { ThemeIconsComponent } from './theme-icons.component'

describe('ThemeIconsComponent', () => {
  let component: ThemeIconsComponent
  let fixture: ComponentFixture<ThemeIconsComponent>

  const iconsApiSpy = jasmine.createSpyObj<IconsInternalAPIService>('IconsInternalAPIService', [
    'findIconSetsByRefId',
    'uploadIconSet',
    'deleteIconSetByRefIdAndPrefix',
    'findIconsByCriteria',
    'updateIcon'
  ])
  const msgServiceSpy = jasmine.createSpyObj<PortalMessageService>('PortalMessageService', ['success', 'error'])
  const iconSets = [
    { refId: 'theme', prefix: 'mdi', name: 'Material Design Icons', version: '7.4.47' },
    { refId: 'theme', prefix: 'fa', name: 'Font Awesome', version: '6.0.0' }
  ]
  const icons = [
    { id: 'i1', name: 'mdi:home', body: '<path d="M0 0"/>' },
    { id: 'i2', name: 'mdi:abacus', body: '<path d="M1 1"/>' }
  ]

  function initTestComponent(): void {
    fixture = TestBed.createComponent(ThemeIconsComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  }

  function activate(name = 'theme'): void {
    fixture.componentRef.setInput('themeName', name)
    fixture.componentRef.setInput('activated', true)
    fixture.detectChanges()
  }

  function selectFile(file?: File): HTMLInputElement {
    const input = fixture.nativeElement.querySelector('#th_detail_icons_upload_input') as HTMLInputElement
    Object.defineProperty(input, 'files', { value: file ? [file] : [], configurable: true })
    input.dispatchEvent(new Event('change'))
    return input
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ThemeIconsComponent,
        TranslateTestingModule.withTranslations({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        }).withDefaultLanguage('en')
      ],
      providers: [provideNoopAnimations()]
    })
      .overrideComponent(ThemeIconsComponent, {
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
    iconsApiSpy.findIconsByCriteria.calls.reset()
    iconsApiSpy.updateIcon.calls.reset()
    msgServiceSpy.success.calls.reset()
    msgServiceSpy.error.calls.reset()
    iconsApiSpy.findIconSetsByRefId.and.returnValue(of({ iconSets }) as any)
    iconsApiSpy.uploadIconSet.and.returnValue(of({}) as any)
    iconsApiSpy.deleteIconSetByRefIdAndPrefix.and.returnValue(of({}) as any)
    iconsApiSpy.findIconsByCriteria.and.returnValue(of({ icons }) as any)
    iconsApiSpy.updateIcon.and.returnValue(of({}) as any)

    initTestComponent()
  })

  function query(selector: string): HTMLElement | null {
    return fixture.nativeElement.querySelector(selector)
  }

  async function openPanel(prefix: string): Promise<void> {
    // click the clickable accordion header that contains the iconset name
    const name = query('#th_detail_icons_header_' + prefix + '_name')!
    ;(name.closest('p-accordion-header') as HTMLElement).click()
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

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

  it('should sort the iconsets by name and treat a missing name as empty', () => {
    // an iconset without a name is treated as the empty string, so it sorts first (two nameless to hit both sides of the comparator)
    iconsApiSpy.findIconSetsByRefId.and.returnValue(
      of({ iconSets: [{ prefix: 'z1' }, { prefix: 'z2' }, { prefix: 'a', name: 'Alpha' }] } as any)
    )

    activate()

    expect(component.iconSets().map((s) => s.prefix)).toEqual(['z1', 'z2', 'a'])
  })

  it('should use an empty list when the response contains no iconsets', () => {
    iconsApiSpy.findIconSetsByRefId.and.returnValue(of({}) as any)

    activate()

    expect(component.iconSets()).toEqual([])
  })

  it('should display prefix, name and version of each iconset in the panel header', () => {
    activate()

    expect(query('#th_detail_icons_header_mdi_name')?.textContent?.trim()).toBe('Material Design Icons')
    expect(query('#th_detail_icons_header_mdi_version')?.textContent?.trim()).toBe('Version: 7.4.47')
    expect(query('#th_detail_icons_action_delete_mdi')).toBeTruthy()
    expect(query('#th_detail_icons_header_fa_name')?.textContent?.trim()).toBe('Font Awesome')
  })

  it('should display a hint when there are no iconsets', () => {
    iconsApiSpy.findIconSetsByRefId.and.returnValue(of({ iconSets: [] }) as any)

    activate()

    expect(query('#th_detail_icons_no_data_message')).toBeTruthy()
  })

  it('should set exceptionKey and display the error when loading fails', () => {
    iconsApiSpy.findIconSetsByRefId.and.returnValue(throwError(() => ({ status: 404 })))

    activate()

    expect(component.exceptionKey()).toBe('EXCEPTIONS.HTTP_STATUS_404.ICONSETS')
    expect(query('#th_detail_icons_error_message')).toBeTruthy()
  })

  it('should clear all data when the tab is deactivated', async () => {
    activate()
    await openPanel('mdi')

    fixture.componentRef.setInput('activated', false)
    fixture.detectChanges()

    expect(component.iconSets()).toEqual([])
    expect(component.openPanels()).toEqual([])
    expect(component.iconsByPrefix()).toEqual({})
  })

  describe('icons of an iconset', () => {
    it('should not load icons before a panel is opened', () => {
      activate()

      expect(iconsApiSpy.findIconsByCriteria).not.toHaveBeenCalled()
    })

    it('should load and display the icons when a panel is opened', async () => {
      activate()

      await openPanel('mdi')

      expect(iconsApiSpy.findIconsByCriteria).toHaveBeenCalledOnceWith({
        refId: 'theme',
        iconCriteria: { prefix: 'mdi' }
      })
      expect(component.openPanels()).toEqual(['mdi'])
      expect(fixture.nativeElement.querySelectorAll('app-theme-icon-list img')).toHaveSize(2)
    })

    it('should not load the icons again when the panel is opened a second time', async () => {
      activate()

      await openPanel('mdi')
      await openPanel('mdi') // closes
      await openPanel('mdi') // opens again

      expect(iconsApiSpy.findIconsByCriteria).toHaveBeenCalledTimes(1)
    })

    it('should use an empty list when the response contains no icons', async () => {
      iconsApiSpy.findIconsByCriteria.and.returnValue(of({}) as any)
      activate()

      await openPanel('mdi')

      expect(component.iconsByPrefix()['mdi']).toEqual([])
    })

    it('should display an error and not cache when loading the icons fails', async () => {
      iconsApiSpy.findIconsByCriteria.and.returnValue(throwError(() => ({ status: 500 })))
      activate()

      await openPanel('mdi')

      expect(msgServiceSpy.error).toHaveBeenCalledWith({ summaryKey: 'ICONSET.ICONS.LOAD_ERROR' })
      expect(component.iconsByPrefix()['mdi']).toBeUndefined()
      expect(component.isLoadingIcons('mdi')).toBeFalse()
    })

    it('should not load icons when no theme name is given', () => {
      component.onPanelChange('mdi')

      expect(iconsApiSpy.findIconsByCriteria).not.toHaveBeenCalled()
    })

    it('should accept an empty or numeric panel value', () => {
      activate()

      component.onPanelChange(null)
      expect(component.openPanels()).toEqual([])

      component.onPanelChange([1, 2])
      expect(component.openPanels()).toEqual(['1', '2'])
    })

    it('should not load the icons twice while they are loading', () => {
      activate()
      component.loadingPrefixes.set(['mdi'])

      component.onPanelChange(['mdi'])

      expect(iconsApiSpy.findIconsByCriteria).not.toHaveBeenCalled()
    })
  })

  describe('onLockedChange', () => {
    it('should update the icon and refresh the local state on success', () => {
      activate()
      component.iconsByPrefix.set({
        mdi: [{ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path/>', locked: false }]
      })

      component.onLockedChange({ id: 'i1', prefix: 'mdi', locked: true })

      expect(iconsApiSpy.updateIcon).toHaveBeenCalledOnceWith({
        refId: 'theme',
        id: 'i1',
        updateIcon: { locked: true }
      })
      expect(msgServiceSpy.success).toHaveBeenCalledWith({ summaryKey: 'ICONSET.ICONS.DETAIL.UPDATE_OK' })
      expect(component.iconsByPrefix()['mdi']?.map((i) => i.locked)).toEqual([true])
    })

    it('should report an error when the update fails', () => {
      activate()
      iconsApiSpy.updateIcon.and.returnValue(throwError(() => ({ status: 500 })))

      component.onLockedChange({ id: 'i1', prefix: 'mdi', locked: true })

      expect(msgServiceSpy.error).toHaveBeenCalledWith({ summaryKey: 'ICONSET.ICONS.DETAIL.UPDATE_ERROR' })
      expect(console.error).toHaveBeenCalledWith('updateIcon', { status: 500 })
    })

    it('should not call the api when no theme name is given', () => {
      component.iconsByPrefix.set({
        mdi: [{ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path/>', locked: false }]
      })

      component.onLockedChange({ id: 'i1', prefix: 'mdi', locked: true })

      expect(iconsApiSpy.updateIcon).not.toHaveBeenCalled()
    })

    it('should only lock the matching icon and keep the other icons untouched', () => {
      activate()
      component.iconsByPrefix.set({
        mdi: [
          { id: 'i1', name: 'mdi:one', type: 'SVG', body: '<path/>', locked: false },
          { id: 'i2', name: 'mdi:two', type: 'SVG', body: '<path/>', locked: false },
          { id: 'i3', name: 'mdi:three', type: 'SVG', body: '<path/>', locked: true }
        ]
      })

      component.onLockedChange({ id: 'i2', prefix: 'mdi', locked: true })

      expect(component.iconsByPrefix()['mdi']?.map((i) => i.locked)).toEqual([false, true, true])
    })

    it('should keep the state when the prefix is not loaded yet', () => {
      activate()
      component.iconsByPrefix.set({})

      component.onLockedChange({ id: 'i1', prefix: 'mdi', locked: true })

      expect(component.iconsByPrefix()).toEqual({})
    })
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

    it('should load the icons of the opened panels again after the upload', async () => {
      activate()
      await openPanel('mdi')
      iconsApiSpy.findIconsByCriteria.calls.reset()

      selectFile(file)

      expect(iconsApiSpy.findIconsByCriteria).toHaveBeenCalledOnceWith({
        refId: 'theme',
        iconCriteria: { prefix: 'mdi' }
      })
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

      const button = query('#th_detail_icons_action_delete_mdi button') as HTMLElement
      button.click()

      expect(iconsApiSpy.deleteIconSetByRefIdAndPrefix).toHaveBeenCalledOnceWith({ refId: 'theme', prefix: 'mdi' })
      expect(msgServiceSpy.success).toHaveBeenCalledWith({ summaryKey: 'ICONSET.DELETE.OK' })
      expect(iconsApiSpy.findIconSetsByRefId).toHaveBeenCalledOnceWith({ refId: 'theme' })
    })

    it('should not toggle the panel when the delete button is clicked', () => {
      activate()

      const button = query('#th_detail_icons_action_delete_mdi button') as HTMLElement
      button.click()
      fixture.detectChanges()

      expect(component.openPanels()).toEqual([])
      expect(iconsApiSpy.findIconsByCriteria).not.toHaveBeenCalled()
    })

    it('should remove the panel and its icons after the deletion', async () => {
      activate()
      await openPanel('mdi')

      // the component sorts the iconsets by name, so do not rely on the array order here
      const mdiSet = iconSets.find((is) => is.prefix === 'mdi')!
      component.onDelete(mdiSet)

      expect(component.openPanels()).toEqual([])
      expect(component.iconsByPrefix()['mdi']).toBeUndefined()
    })

    it('should display an error when the deletion fails', () => {
      iconsApiSpy.deleteIconSetByRefIdAndPrefix.and.returnValue(throwError(() => new Error('failed')))

      component.onDelete(iconSets[0])

      expect(msgServiceSpy.error).toHaveBeenCalledWith({ summaryKey: 'ICONSET.DELETE.NOK' })
    })
  })

  it('should open the file dialog when the add button is clicked', () => {
    activate()
    const input = query('#th_detail_icons_upload_input') as HTMLInputElement
    const clickSpy = spyOn(input, 'click')

    const button = query('#th_detail_icons_action_add button') as HTMLElement
    button.click()

    expect(clickSpy).toHaveBeenCalled()
  })
})
