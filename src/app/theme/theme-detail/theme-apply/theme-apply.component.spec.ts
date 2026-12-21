import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing'
import { TranslateService } from '@ngx-translate/core'
import { throwError } from 'rxjs'

import { ConfirmationService } from 'primeng/api'
import { Select } from 'primeng/select'

import { PortalMessageService } from '@onecx/angular-integration-interface'
import { provideTranslateTestingService } from '@onecx/angular-testing'

import { Theme } from 'src/app/shared/generated'
import { ThemeApplyComponent } from './theme-apply.component'

describe('ThemeApplyComponent', () => {
  let component: ThemeApplyComponent
  let fixture: ComponentFixture<ThemeApplyComponent>

  let confirmationService: ConfirmationService
  const msgServiceSpy = jasmine.createSpyObj<PortalMessageService>('PortalMessageService', ['success', 'error'])

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ThemeApplyComponent],
      providers: [
        ConfirmationService,
        provideTranslateTestingService({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        })
      ]
    })
      .overrideComponent(ThemeApplyComponent, {
        add: {
          providers: [{ provide: PortalMessageService, useValue: msgServiceSpy }]
        }
      })
      .compileComponents()

    const translate = TestBed.inject(TranslateService)
    translate.setFallbackLang('de')
  }))

  beforeEach(() => {
    fixture = TestBed.createComponent(ThemeApplyComponent)
    component = fixture.componentInstance
    fixture.componentRef.setInput('changeMode', 'VIEW')
    fixture.componentRef.setInput('isCurrentTheme', true)
    fixture.componentRef.setInput('autoApply', true)
    fixture.componentRef.setInput('theme', undefined)
    confirmationService = fixture.debugElement.injector.get(ConfirmationService)
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  describe('default inputs', () => {
    it('should have default inputs', () => {
      expect(component.changeMode()).toBe('VIEW')
      expect(component.isCurrentTheme()).toBeTrue()
      expect(component.autoApply()).toBeTrue()
    })
  })

  describe('onSelectThemeTemplate', () => {
    let dropdownMock: jasmine.SpyObj<Select>

    beforeEach(() => {
      dropdownMock = jasmine.createSpyObj<Select>('Select', ['clear'])
    })

    it('should not trigger confirmation if no theme matches the event value', () => {
      const confirmSpy = spyOn(confirmationService, 'confirm')
      const themes: Theme[] = [{ id: '1', name: 'theme-a', displayName: 'Theme A' }]

      component.onSelectThemeTemplate({ value: 'non-existent' }, themes, dropdownMock)

      expect(confirmSpy).not.toHaveBeenCalled()
    })

    it('should not trigger confirmation if theme has no id', () => {
      const confirmSpy = spyOn(confirmationService, 'confirm')
      const themes: Theme[] = [{ name: 'theme-a', displayName: 'Theme A' }]

      component.onSelectThemeTemplate({ value: 'theme-a' }, themes, dropdownMock)

      expect(confirmSpy).not.toHaveBeenCalled()
    })

    it('should not trigger confirmation if theme has no displayName', () => {
      const confirmSpy = spyOn(confirmationService, 'confirm')
      const themes: Theme[] = [{ id: '1', name: 'theme-a' }]

      component.onSelectThemeTemplate({ value: 'theme-a' }, themes, dropdownMock)

      expect(confirmSpy).not.toHaveBeenCalled()
    })

    it('should trigger confirmation dialog when theme with id and displayName is selected', async () => {
      const confirmSpy = spyOn(confirmationService, 'confirm')
      const themes: Theme[] = [{ id: '1', name: 'theme-a', displayName: 'Theme A' }]

      component.onSelectThemeTemplate({ value: 'theme-a' }, themes, dropdownMock)
      await fixture.whenStable()

      expect(confirmSpy).toHaveBeenCalled()
      const confirmArg = confirmSpy.calls.mostRecent().args[0]
      expect(confirmArg.key).toBe('template')
      expect(confirmArg.icon).toBe('pi pi-question-circle danger-action-text')
      expect(confirmArg.defaultFocus).toBe('reject')
      expect(confirmArg.dismissableMask).toBeTrue()
    })

    it('should emit templatingThemeData and clear dropdown on accept', async () => {
      const emitSpy = spyOn(component.templatingThemeData, 'emit')
      spyOn(confirmationService, 'confirm').and.callFake((confirmation: any) => {
        confirmation.accept()
        return confirmationService
      })
      const themes: Theme[] = [{ id: '1', name: 'theme-a', displayName: 'Theme A' }]

      component.onSelectThemeTemplate({ value: 'theme-a' }, themes, dropdownMock)
      await fixture.whenStable()

      expect(dropdownMock.clear).toHaveBeenCalled()
      expect(emitSpy).toHaveBeenCalled()
      const emitted = emitSpy.calls.mostRecent().args[0]
      expect(emitted?.id).toBe('1')
    })

    it('should log translation errors when confirming theme template', async () => {
      const error = new Error('translation failed')
      const translate = TestBed.inject(TranslateService)
      spyOn(translate, 'get').and.returnValue(throwError(() => error))
      spyOn(console, 'error')
      const themes: Theme[] = [{ id: '1', name: 'theme-a', displayName: 'Theme A' }]

      component.onSelectThemeTemplate({ value: 'theme-a' }, themes, dropdownMock)
      await Promise.resolve()

      expect(console.error).toHaveBeenCalledWith(error)
    })

    it('should clear dropdown on reject', async () => {
      spyOn(confirmationService, 'confirm').and.callFake((confirmation: any) => {
        confirmation.reject()
        return confirmationService
      })
      const themes: Theme[] = [{ id: '1', name: 'theme-a', displayName: 'Theme A' }]

      component.onSelectThemeTemplate({ value: 'theme-a' }, themes, dropdownMock)
      await fixture.whenStable()

      expect(dropdownMock.clear).toHaveBeenCalled()
    })
  })
})
